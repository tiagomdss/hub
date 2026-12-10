import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {ref,computed} from 'vue'
import {parse} from 'vue/compiler-sfc'

test('interface motion follows both account preference and system changes',()=>{
  const settings=ref({accessibility:{reducedMotion:false}})
  const system=ref('no-preference')
  const source=readFileSync(new URL('../app/composables/useHubMotion.ts',import.meta.url),'utf8')
  const context={useAccountSettings:()=>({settings}),usePreferredReducedMotion:()=>system,computed}
  const allowed=runInNewContext(source.replace('export function','function')+'\nuseHubMotion()',context)
  assert.equal(allowed.value,true)
  settings.value.accessibility.reducedMotion=true
  assert.equal(allowed.value,false)
  settings.value.accessibility.reducedMotion=false
  system.value='reduce'
  assert.equal(allowed.value,false)
  system.value='no-preference'
  assert.equal(allowed.value,true)
})

test('settings animate only when allowed and keep scrollbar scoped to the panel',()=>{
  const source=readFileSync(new URL('../app/components/HubSettings.vue',import.meta.url),'utf8')
  const {descriptor}=parse(source)
  assert.match(descriptor.template!.content,/motionAllowed && section!=='mail'\?'animate-settings-arrive':''/)
  assert.match(descriptor.template!.content,/id="hub-settings-content"[^>]*hub-scrollbar/)
  assert.match(source,/scrollPanel.value.scrollTop=0/)
  assert.doesNotMatch(descriptor.template!.content,/@keydown="keys"/)
})

test('calendar disables Vue transitions when interface motion is reduced',()=>{
  const source=readFileSync(new URL('../app/components/HubCalendar.vue',import.meta.url),'utf8')
  assert.match(source,/<Transition :css="motionAllowed"/)
  assert.match(source,/const motionAllowed=useHubMotion\(\)/)
})
