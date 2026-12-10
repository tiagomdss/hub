import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate,compileScript} from '@vue/compiler-sfc'
import {createRequire,stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'
import ts from 'typescript'
import {createSSRApp,defineComponent,h,ref,computed} from 'vue'
import {renderToString} from 'vue/server-renderer'

const read=(file:string)=>readFileSync(new URL('../'+file,import.meta.url),'utf8')
test('organizing actions exist in both individual and grouped message readers',()=>{
  assert.match(read('app/app.vue'),/:ids="\[selected\.id\]"/)
  assert.match(read('app/components/MailConversation.vue'),/:ids="\[item\.id\]"/)
})
test('mail toolbar exposes named actions, destination and safe confirmation',()=>{
  const source=read('app/components/MailMessageActions.vue')
  for(const action of ['move','flag','trash'])assert.ok(source.includes(`choose('${action}')`))
  assert.match(source,/Pasta de destino/)
  assert.match(source,/await confirmDialog/)
  assert.match(source,/confirmed:true/)
  assert.match(source,/min-h-11/)
  assert.match(source,/motion-reduce:transition-none/)
  assert.equal(parse(source).descriptor.styles.length,0)
  assert.doesNotMatch(source,/class="mail-(manage|direct-actions|selection-count)/)
})
test('mail action templates compile without Vue errors',()=>{
  for(const file of ['app/app.vue','app/components/MailMessageActions.vue','app/components/MailConversation.vue','app/components/MailRowActions.vue']){
    const {descriptor,errors}=parse(read(file))
    assert.deepEqual(errors,[])
    const result=compileTemplate({source:descriptor.template!.content,filename:file,id:'mail-action-test'})
    assert.deepEqual(result.errors,[])
  }
})
test('all three hover actions render in both grouped and individual modes',async()=>{
  const {descriptor}=parse(read('app/components/MailRowActions.vue'))
  const source=compileScript(descriptor,{id:'row-actions',inlineTemplate:true}).content
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  const module={exports:{} as any}
  new Function('require','module','exports',js)(createRequire(import.meta.url),module,module.exports)
  for(const grouped of [false,true])for(const unread of [false,true])for(const flagged of [false,true])for(const disabled of [false,true]){
    const app=createSSRApp(module.exports.default,{grouped,unread,flagged,disabled})
    app.component('UButton',defineComponent({
      props:['icon','variant','color'],
      setup(_, {attrs,slots}){return()=>h('button',attrs,slots.default?.())},
    }))
    app.component('UDropdownMenu',defineComponent({setup(){return()=>h('div',{'data-compact-actions':true})}}))
    const html=await renderToString(app)
    assert.equal((html.match(/<button/g)||[]).length,3)
    assert.ok(html.includes(`aria-label="${flagged?'Remover favorito':'Favoritar'}"`))
    assert.ok(html.includes(`aria-pressed="${flagged}"`))
    assert.ok(html.includes(grouped?'Ações na conversa desta pasta':'Ações na mensagem'))
    assert.equal((html.match(/ disabled/g)||[]).length,disabled?3:0)
    assert.match(html,/aria-label="Mover para lixeira"/)
    assert.ok(html.includes(unread?'Marcar como lida':'Marcar como não lida'))
  }
  const app=read('app/app.vue')
  assert.match(app,/<MailRowActions v-if="!selectionMode"/)
  assert.match(app,/@action="quickRowAction\(\$event,message\)"/)
  assert.match(app,/mailDragIds\(message,source/)
  assert.match(app,/class="message"\s+:draggable="false"/)
})

import {spamSenderTarget,spamSenderNotice} from '../shared/mail-spam-senders.ts'

test('toolbar preserves confirmation, grouped IDs, destination and uncertain-result protection',async()=>{
  const {descriptor}=parse(read('app/components/MailMessageActions.vue'))
  const script=stripTypeScriptTypes(descriptor.scriptSetup!.content.replace(/^import .*mail-spam-senders.*$/m,''))
  const props={ids:['12','13'],folders:[{id:'8',name:'Arquivo'},{id:'9',name:'Equipe'}],disabled:false}
  let accepted=false,fail=false
  const requests:any[]=[],confirmations:string[]=[],events:string[]=[]
  const state=runInNewContext(`${script}\n;({choose,execute,action,destination,busy,error,notice,uncertain,expanded,blocked,extraActions})`,{
    ref,computed,spamSenderTarget,spamSenderNotice,watch:()=>{},defineProps:()=>props,defineEmits:()=>((event:string)=>events.push(event)),
    useHubDialog:()=>({confirm:async(message:string)=>{confirmations.push(message);return accepted},active:ref(false)}),
    crypto:{randomUUID:()=> '12345678-1234-1234-1234-123456789012'},
    $fetch:async(url:string,options:any)=>{requests.push({url,...options});if(fail)throw new Error('offline');return {}},
  })
  state.choose('move')
  assert.equal(state.expanded.value,true)
  await state.execute()
  assert.match(state.error.value,/Escolha a pasta/)
  assert.equal(confirmations.length,0)
  state.destination.value='9'
  await state.execute()
  assert.equal(requests.length,0)
  accepted=true
  for(const action of ['move','read','unread','flag','unflag','archive','trash','spam','notSpam']){
    state.action.value=action
    await state.execute()
    const request=requests.at(-1)
    assert.equal(request.url,'/api/mail/actions')
    assert.equal(request.body.action,action==='archive'?'move':action)
    assert.equal(request.body.folder,action==='archive'?'8':'9')
    assert.deepEqual([...request.body.ids],props.ids)
    assert.equal(request.body.confirmed,true)
    assert.equal(request.retry,0)
    assert.equal(state.busy.value,false)
  }
  assert.equal(events.length,9)
  assert.ok(confirmations.some(message=>message.includes('Nenhuma exclusão permanente')))
  assert.ok(confirmations.some(message=>message.includes('removidos dos permitidos')))
  assert.equal(state.extraActions.value.length,6)
  fail=true
  await state.execute()
  assert.equal(state.uncertain.value,true)
  assert.equal(state.blocked.value,true)
  const count=requests.length
  await state.execute()
  assert.equal(requests.length,count)
  assert.equal(events.length,9)
})
test('reader toolbar has no duplicated generic action selector',()=>{
  const source=read('app/components/MailMessageActions.vue')
  assert.doesNotMatch(source,/aria-label="Ação nas mensagens"/)
  assert.match(source,/v-if="expanded"/)
  assert.match(source,/aria-label="Excluir mensagem"/)
})
test('responsive mail prioritizes reading and keeps movement independent of grouping',()=>{
  const css=read('app/assets/mail-modern.css'),app=read('app/app.vue')
  assert.match(css,/@media\(max-width:1360px\)/)
  assert.match(css,/@media\(max-width:1000px\)/)
  assert.match(css,/@media\(max-width:760px\)/)
  assert.match(css,/prefers-reduced-motion:reduce/)
  assert.match(app,/:draggable="false"/)
  assert.match(app,/mailDragIds\(conversation,conversation.folder/)
  assert.match(read('server/api/mail/conversation.get.ts'),/inid:\$\{folder\}/)
})
test('motion restoration is one-time, backed up and excludes accessibility settings',()=>{
  const sql=read('database/migrations/012_restore_mail_motion.sql')
  assert.match(sql,/hub_mail_motion_backup_012/)
  assert.match(sql,/namespace='mail'/)
  assert.match(sql,/version=12/)
  assert.match(sql,/p.version=p.version\+1/)
  assert.doesNotMatch(sql,/reducedMotion|DELETE FROM/)
})
