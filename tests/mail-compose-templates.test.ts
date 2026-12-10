import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {stripTypeScriptTypes} from 'node:module'
import {parse} from 'vue/compiler-sfc'
import {computed,ref} from 'vue'

const component = (name:string) => readFileSync(new URL('../app/components/'+name+'.vue',import.meta.url),'utf8')

test('template insertion remains in the composer footer; management stays outside the writing canvas',()=>{
  const composer = parse(component('MailComposer')).descriptor.template!.content
  const footer = composer.slice(composer.indexOf('<footer'),composer.indexOf('</footer>'))
  assert.equal(composer.match(/<MailTemplates\b/g)?.length,1)
  assert.match(footer,/<MailTemplates\b/)
  assert.match(footer,/:items="signatureChoices"/)
  const templates = parse(component('MailTemplates')).descriptor.template!.content
  assert.match(templates,/<UDropdownMenu\b/)
  assert.doesNotMatch(templates,/<details\b/)
  assert.match(templates,/<UModal\b[\s\S]*Salvar modelo[\s\S]*Remover modelo/)
})

test('template manager separates insertion, creation and confirmed removal',async()=>{
  const script = parse(component('MailTemplates')).descriptor.scriptSetup!.content.replace(/^import .*$/gm,'')
  const row = {id:'abc',name:'Saudação',text:'Bom dia.',subject:'Reunião'}
  const settings = ref({templates:[row]})
  const props = {disabled:false,account:'qa@example.test',text:'Texto atual',subject:'Assunto atual'}
  const actions:string[] = []
  let writes=0
  const result = runInNewContext(stripTypeScriptTypes(script)+'\n;({menu,managerOpen,name,pendingRemoval,save,remove,closeManager})',{
    defineProps:()=>props,defineEmits:()=>(name:string,item:typeof row)=>actions.push(name+':'+item.id),
    ref,computed,useHubFeedback:()=>{},crypto:{randomUUID:()=>'nova'},
    useAccountSettings:()=>({settings,update:async(next:typeof settings.value)=>{writes++;settings.value=next;return true}}),
  })
  result.menu.value[0][0].onSelect()
  assert.deepEqual(actions,['apply:abc']);assert.equal(writes,0)
  result.menu.value[1][0].onSelect();assert.equal(result.managerOpen.value,true)
  result.name.value='Novo';await result.save()
  assert.equal(writes,1);assert.equal(settings.value.templates[1]?.text,'Texto atual')
  await result.remove();assert.equal(writes,1)
  result.pendingRemoval.value=row;result.closeManager();await result.remove()
  assert.equal(writes,1)
  result.pendingRemoval.value=row;await result.remove()
  assert.equal(writes,2);assert.deepEqual(Array.from(settings.value.templates,x=>x.id),['nova'])
  props.disabled=true;result.name.value='Bloqueado';await result.save();assert.equal(writes,2)
})
