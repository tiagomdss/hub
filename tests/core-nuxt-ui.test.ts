import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {parse,compileScript,compileTemplate} from 'vue/compiler-sfc'
import {runInNewContext} from 'node:vm'
import {stripTypeScriptTypes} from 'node:module'
import {ref} from 'vue'

const read=(name:string)=>readFileSync(new URL('../app/'+name,import.meta.url),'utf8')
test('mail, calendar and contacts have no native form controls in their templates',()=>{
  const files=readdirSync(new URL('../app/components/',import.meta.url)).filter(name=>/^(Mail|Calendar|HubContacts)/.test(name)&&name.endsWith('.vue'))
  for(const file of files){
    const {descriptor,errors}=parse(read('components/'+file))
    assert.deepEqual(errors,[],file)
    assert.doesNotMatch(descriptor.template?.content||'',/<(?:button|input|select|textarea|dialog)\b/,file)
  }
  const {descriptor}=parse(read('app.vue'))
  assert.doesNotMatch(descriptor.template!.content,/<(?:button|input|select|textarea)\b/)
})
test('calendar import uses the Nuxt UI upload surface instead of a native file field',()=>{
  const {descriptor}=parse(read('components/CalendarImportSettings.vue'))
  assert.match(descriptor.template!.content,/<UFileUpload\b/)
  assert.doesNotMatch(descriptor.template!.content,/type=["']file["']/)
  assert.equal(descriptor.styles.length,0)
})
test('migrated editor and modal templates compile with their script bindings',()=>{
  for(const name of ['MailComposer','MailRichEditor','MailAddressBook','HubSettings','CalendarEventEditor','CalendarImportSettings','HubToastHost']){
    const {descriptor}=parse(read('components/'+name+'.vue'))
    const script=compileScript(descriptor,{id:name})
    assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:name,id:name,compilerOptions:{bindingMetadata:script.bindings}}).errors,[],name)
  }
})
test('notification bridge uses native Nuxt UI lifetime and preserves existing API',()=>{
  const {descriptor}=parse(read('components/HubToastHost.vue'))
  const items=ref<any[]>([]),added:any[]=[],removed:string[]=[],dismissed:string[]=[]
  let changed:(items:any[])=>void=()=>{},cleanup=()=>{}
  runInNewContext(stripTypeScriptTypes(descriptor.scriptSetup!.content),{
    useHubToast:()=>({items,dismiss:(id:string)=>dismissed.push(id)}),
    useToast:()=>({add:(item:any)=>added.push(item),remove:(id:string)=>removed.push(id)}),
    watch:(_:unknown,callback:typeof changed)=>{changed=callback;callback(items.value)},
    onBeforeUnmount:(callback:()=>void)=>{cleanup=callback},
  })
  const item={id:'test',message:'Teste',kind:'error',duration:10000}
  changed([item]);changed([item])
  assert.equal(added.length,1)
  assert.equal(added[0].description,'Teste')
  assert.equal(added[0].color,'error')
  assert.equal(added[0].duration,10000)
  added[0]['onUpdate:open'](false)
  assert.deepEqual(dismissed,['test'])
  changed([]);assert.deepEqual(removed,['test'])
  cleanup()
  assert.match(read('app.vue'),/progress:true/)
  assert.doesNotMatch(read('components/HubToastHost.vue'),/setInterval|UAlert|HubToastItem/)
})
