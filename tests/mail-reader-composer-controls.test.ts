import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRequire,stripTypeScriptTypes} from 'node:module'
import {ref,computed} from 'vue'
import {parse,compileTemplate} from 'vue/compiler-sfc'
import {Editor,Node as TiptapNode} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import {createSignatureWriter} from '../app/utils/mail-signature-writer.ts'

const read=(name:string)=>readFileSync(new URL('../app/components/'+name+'.vue',import.meta.url),'utf8')

test('footer chooser and compact shortcuts compile with accessible names',()=>{
  for(const name of ['MailComposer','MailReplyShortcuts','MailRichEditor']){
    const {descriptor,errors}=parse(read(name))
    assert.deepEqual(errors,[])
    assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:name+'.vue',id:'mail-rebrand'}).errors,[])
  }
  const composer=read('MailComposer')
  const footer=composer.slice(composer.indexOf('<footer'),composer.indexOf('</footer>'))
  assert.match(footer,/:items="signatureChoices"/)
  assert.doesNotMatch(composer,/class="compose-signature"/)
  assert.match(read('MailReplyShortcuts'),/:aria-label="action.label"/)
})

test('rich signature swap preserves body and protects manual formatting or text edits',()=>{
  const {JSDOM}=createRequire(import.meta.url)('jsdom')
  const dom=new JSDOM('<html><body></body></html>')
  for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,Node:dom.window.Node,HTMLElement:dom.window.HTMLElement,getSelection:dom.window.getSelection.bind(dom.window)})){
    Object.defineProperty(globalThis,key,{value,configurable:true})
  }
  const sig=TiptapNode.create({name:'mailSignature',group:'block',content:'block*',parseHTML:()=>[{tag:'div[data-ntl-signature]'}],renderHTML:()=>['div',{'data-ntl-signature':''},0]})
  const editor=new Editor({extensions:[StarterKit,sig],content:'<p>Minha mensagem</p><div data-ntl-signature></div><blockquote><p>Conversa anterior</p></blockquote>'})
  try{
    const apply=createSignatureWriter()
    assert.ok(apply(editor,'<p>Assinatura A</p>'))
    assert.ok(apply(editor,'<p><strong>Assinatura B</strong></p>'))
    assert.ok(!editor.getHTML().includes('Assinatura A'))
    assert.match(editor.getHTML(),/Minha mensagem.*Assinatura B.*Conversa anterior/)
    assert.ok(apply(editor,''))
    assert.doesNotMatch(editor.getHTML(),/Assinatura [AB]/)
    assert.ok(apply(editor,'<p><strong>Assinatura C</strong></p>'))
    let pos=0;editor.state.doc.forEach((n,p)=>{if(n.type.name==='mailSignature')pos=p})
    const content=editor.state.doc.nodeAt(pos)!
    editor.view.dispatch(editor.state.tr.removeMark(pos+2,pos+content.nodeSize-2,editor.schema.marks.strong||editor.schema.marks.bold))
    const edited=editor.getHTML()
    assert.doesNotMatch(edited,/<strong>Assinatura C/)
    assert.equal(apply(editor,'<p>Substituto</p>'),false)
    assert.equal(editor.getHTML(),edited)
  }finally{editor.destroy();dom.window.close()}
})

async function composerState(mode:string,draft?:object){
  const script=parse(read('MailComposer')).descriptor.scriptSetup!.content.replace(/^import .*$/gm,'')
  const mounted:Array<()=>unknown>=[],writes:string[]=[],requests:string[]=[]
  const result=runInNewContext(stripTypeScriptTypes(script)+'\n;({richEditor,signatureId,signatureLabel,setSignature,userEdited})',{
    defineProps:()=>({mode,draft,account:'teste@example.org'}),defineEmits:()=>()=>{},defineExpose:()=>{},
    useHubDialog:()=>({}),useHubFeedback:()=>{},ref,computed,watch:()=>{},
    onMounted:(fn:()=>unknown)=>mounted.push(fn),onBeforeUnmount:()=>{},window:{addEventListener(){}},
    setTimeout:()=>1,clearTimeout:()=>{},crypto:{randomUUID:()=> 'test'},
    $fetch:async(url:string)=>{requests.push(url);return {signatures:[{id:'new',name:'Formal',text:'Formal'},{id:'reply',name:'Curta',text:'Curta'}],newMessages:'new',replies:'reply'}},
  })
  result.richEditor.value={applySignature:(text:string)=>{writes.push(text);return true}}
  for(const fn of mounted)await fn()
  return {result,writes,requests}
}
test('new, reply and forward apply the account defaults; drafts keep their saved body',async()=>{
  for(const mode of ['new','reply','replyAll','forward']){
    const {result,writes,requests}=await composerState(mode)
    assert.deepEqual(writes,[mode==='new'?'Formal':'Curta'])
    assert.equal(result.userEdited.value,false)
    result.setSignature('')
    assert.equal(result.signatureId.value,'')
    assert.deepEqual(requests,['/api/mail/signatures'])
  }
  const {writes}=await composerState('new',{id:'123',text:'Rascunho personalizado',subject:'Em andamento'})
  assert.deepEqual(writes,[])
})
