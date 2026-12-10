import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { Editor, Node as TiptapNode, generateHTML, generateJSON } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { MailTable, MailTableCell, MailTableHeader } from '../app/utils/mail-layout-table.ts'
import { mailEditorOutput } from '../app/utils/mail-editor-output.ts'
import { createSignatureWriter } from '../app/utils/mail-signature-writer.ts'

// Mirror just the two Nuxt aliases used by browser code in Node's native TS runner.
const testAlias = registerHooks({ resolve(specifier,context,next) {
  if (/^~~\/shared\/mail-(?:formatting|image-url)$/.test(specifier))
    return {url:new URL('../'+specifier.slice(3)+'.ts',import.meta.url).href,shortCircuit:true}
  return next(specifier,context)
}})
const { MailSpan, MailStyles, MailStyledText, MailStyledBlock }=await import('../app/utils/mail-editor-formatting.ts')
const { signatureInputHtml }=await import('../app/utils/mail-signature-input.ts')
testAlias.deregister()
import { outgoingHtml, draftEditorHtml, composeMime } from '../server/utils/mail-rich.ts'
import { signatures } from '../server/utils/mail-signatures.ts'

const { JSDOM } = createRequire(import.meta.url)('jsdom')
const dom = new JSDOM('<!doctype html><html><body></body></html>')
Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable:true },
  document: { value: dom.window.document, configurable:true },
  navigator: {value:dom.window.navigator,configurable:true},
  Node: {value:dom.window.Node,configurable:true},
  HTMLElement: {value:dom.window.HTMLElement,configurable:true},
  getComputedStyle: {value:dom.window.getComputedStyle,configurable:true},
})
const extensions = [StarterKit.configure({link:{autolink:false,openOnClick:false,protocols:['https','mailto','tel']}}),
  Image.configure({inline:true}), TableKit.configure({table:false,tableCell:false,tableHeader:false}), MailTable, MailTableCell, MailTableHeader, MailStyles, MailSpan, MailStyledText, MailStyledBlock]
const fixture = `<table role="presentation" width="480" style="width:480px;max-width:100%;border-collapse:separate;border-spacing:0;border:1px solid rgb(224, 230, 232);border-radius:36px;background-color:rgb(255, 255, 255)"><tr>
<td style="padding:22px 20px;border-radius:35px 0px 0px 35px;background-color:rgb(255, 255, 255)">
<div style="font-size:18px;line-height:24px;font-weight:bold;color:#172d38;margin:0 0 5px">Nome de Teste</div>
<div style="font-size:13px;line-height:19px;color:#53636c;margin:0 0 12px">Cargo de teste</div>
<div style="font-size:12px;line-height:20px"><a href="mailto:teste@ntl.com.br" style="color:#175b70;text-decoration:none">teste@ntl.com.br</a><br><a href="tel:1133334444">Telefone</a></div></td>
<td style="width:120px;padding:16px 8px;border-left:1px solid rgb(224, 230, 232);border-radius:0px 35px 35px 0px;vertical-align:middle"><img src="https://assinatura.ntl.com.br/ntl-calm.gif" width="104" height="57" style="display:block;width:104px;height:57px;border:0;background-color:#ffffff"></td>
</tr></table>`

function check(html:string) {
  assert.match(html, /border-radius:36px/)
  assert.match(html, /padding:22px 20px/)
  assert.match(html, /border-radius:35px 0px 0px 35px/)
  assert.match(html, /border-left:1px solid rgb\(224, 230, 232\)/)
  assert.match(html, /role="presentation"/)
  assert.match(html, /font-size:18px/)
  assert.match(html, /line-height:24px/)
  assert.match(html, /color:(?:#175b70|rgb\(23, 91, 112\))/)
  assert.match(html, /href="tel:1133334444"/)
  assert.match(html, /display:block/)
  assert.match(html, /ntl-calm\.gif/)
}

test('signature styles survive paste, save, server reload, re-edit and MIME serialization', () => {
  let html=fixture
  for(let cycle=0;cycle<3;cycle++) {
    html=generateHTML(generateJSON(html,extensions),extensions)
    html=outgoingHtml(html)
    html=signatures({signature:{id:'test',name:'Test',content:{type:'text/html',_content:html}}})[0]!.html
    html=draftEditorHtml(html,'test',[])
    check(html)
  }
  check(composeMime('Teste',html)[0]!.mp![1]!.content._content)
})

test('layout allowlist still rejects executable CSS, scripts and unsafe links', () => {
  const html=outgoingHtml('<div onclick="bad()" style="position:fixed;background-image:url(https://bad.test);padding:expression(bad());border-radius:36px;color:#123456"><script>bad()</script><a href="javascript:bad()" style="color:#123456">Link</a><img src="http://127.0.0.1/x" onerror="bad()"></div>')
  assert.doesNotMatch(html,/onclick|onerror|position:|background-image|expression|<script|javascript:|127\.0\.0\.1/)
  assert.match(html,/border-radius:36px/)
})

const synthetic=readFileSync(new URL('./fixtures/assinatura-ntl-sintetica.html',import.meta.url),'utf8')
const signatureNode=TiptapNode.create({name:'mailSignature',group:'block',content:'block*',
  parseHTML:()=>[{tag:'div[data-ntl-signature]'}],renderHTML:()=>['div',{'data-ntl-signature':''},0]})
for(const method of ['rich-paste','html-file','saved-account'] as const){
  test('synthetic NTL layout: '+method+' → settings → account → composer → MIME',()=>{
    const settings=new Editor({extensions,enablePasteRules:false,content:method==='saved-account'?outgoingHtml(synthetic):'<p></p>',
      editorProps:{transformPastedHTML:signatureInputHtml}})
    const composer=new Editor({extensions:[...extensions,signatureNode],content:'<p>Corpo</p><div data-ntl-signature></div>'})
    try{
      if(method==='rich-paste')assert.equal(settings.view.pasteHTML(synthetic,new dom.window.Event('paste')),true)
      if(method==='html-file')settings.commands.setContent(signatureInputHtml(synthetic))
      const getTable=(root:ParentNode)=>root.querySelector('table')!
      const check=(root:ParentNode)=>{
        const tables=[...root.querySelectorAll('table')]
        assert.equal(tables.length,3)
        assert.ok(tables.every(t=>t.getAttribute('role')==='presentation'&&!t.querySelector('colgroup')))
        assert.equal(tables[0]!.style.width,'536px');assert.match(tables[0]!.style.fontFamily,/Arial/)
        assert.equal(tables[1]!.style.width,'100%');assert.equal(tables[0]!.cellPadding,'0')
        const cells=tables[2]!.rows[0]!.cells
        assert.equal(cells[0]!.style.borderLeftWidth,'3px');assert.equal(cells[0]!.style.width,'304px')
        assert.equal(cells[1]!.style.width,'1px');assert.equal(cells[1]!.style.fontSize,'0px')
        assert.equal(cells[2]!.getAttribute('valign'),'middle');assert.equal(cells[2]!.getAttribute('align'),'center')
        assert.match(cells[0]!.querySelector('div')!.textContent!,/Lia Aurora Exemplo/)
        assert.match(cells[0]!.querySelector('a')!.getAttribute('style')!,/color:/)
        const logo=cells[2]!.querySelector('img[alt="NTL Nova Tecnologia"]')!
        assert.equal(logo.getAttribute('width'),'170');assert.equal(logo.getAttribute('src'),'https://assets.example.org/ntl-fixture.gif')
      }
      check(settings.view.dom)
      const saved=signatures({signature:{id:'sample',name:'Fictícia',content:{type:'text/html',_content:outgoingHtml(mailEditorOutput(settings.getHTML()))}}})[0]!
      settings.commands.setContent(saved.html);check(settings.view.dom)
      assert.ok(createSignatureWriter()(composer,'<p>-- </p>'+saved.html));check(composer.view.dom)
      const body=composeMime('Corpo',mailEditorOutput(composer.getHTML()))[0]!.mp![1]!.content._content
      const final=new dom.window.DOMParser().parseFromString(body,'text/html')
      check(final)
      assert.equal(getTable(final).querySelector('img')!.parentElement!.tagName,'TD')
      assert.doesNotMatch(body,/data-ntl-|ProseMirror|tableWrapper/)
    }finally{settings.destroy();composer.destroy()}
  })
}
test('nested layout inference is narrow; normal grids remain editable tables',()=>{
  const editor=new Editor({extensions,content:'<table><tr><th>Preço</th><th>Quantidade</th></tr><tr><td>10</td><td>2</td></tr></table>'})
  try{
    assert.ok(editor.view.dom.querySelector('.tableWrapper table colgroup'))
    assert.equal(editor.view.dom.querySelector('table[role="presentation"]'),null)
    editor.commands.setTextSelection(3)
    assert.ok(editor.commands.addRowAfter())
    assert.equal(editor.view.dom.querySelectorAll('tr').length,3)
    editor.commands.setContent(synthetic.replaceAll('role="presentation"',''))
    assert.equal(editor.view.dom.querySelectorAll('table[role="presentation"]').length,3)
  }finally{editor.destroy()}
})
test('untrusted imported presentation does not grant extra HTML, styles or image access',()=>{
  const result=signatureInputHtml('<html><head><title>Ignore</title></head><body><style>Ignore too</style><div class="external" style="position:absolute;padding-left:8px;background:#ffffff">Exemplo<img src="http://localhost/logo.png" alt="apenas texto"></div></body></html>')
  assert.doesNotMatch(result,/Ignore|class=|position:|<img|localhost|<style|<title/)
  assert.match(result,/padding-left:8px/);assert.match(result,/apenas texto/)
})
