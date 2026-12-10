import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {useExternalHubNavigation} from '../app/composables/useExternalHubNavigation.ts'
import type {ExternalHubApp} from '../shared/external-hub-app.ts'

const sample:ExternalHubApp = {id:'study',label:'Estudo',description:'',icon:'book',mode:'embed',url:'https://training.example/'}
const tab:ExternalHubApp = {...sample,id:'help',mode:'new-tab'}
const flush = () => new Promise<void>(done => setImmediate(done))
type Reply = {apps:ExternalHubApp[]}
function deferred<T>() { let resolve!:(x:T)=>void; const promise=new Promise<T>(r=>{resolve=r}); return {promise,resolve} }
function fixture(catalog:(id?:string)=>Promise<Reply>, start='#correio'){
  let hash=start
  const nav=useExternalHubNavigation({catalog,origin:()=> 'https://hub.example',hash:()=>hash,replaceWithMail:()=>{hash='#correio'}})
  return {nav,hash:()=>hash,go:(next:string)=>{hash=next;return nav.syncHash(next)}}
}
test('direct link waits for a signed-in catalog then revalidates the approved embed',async()=>{
  const calls:(string|undefined)[]=[]
  const f=fixture(async id=>{calls.push(id);return {apps:id?[sample]:[sample,tab]}},'#app/study')
  assert.equal(f.go(f.hash()),true)
  await f.nav.setAccount('')
  assert.deepEqual(calls,[])
  await f.nav.setAccount('test@company.example');await flush()
  assert.equal(f.nav.active.value?.id,'study')
  assert.deepEqual(calls,[undefined,'study'])
  assert.equal(f.go('#calendario'),false);assert.equal(f.nav.active.value,null)
  f.go('#app/study');await flush();assert.equal(f.nav.active.value?.id,'study')
  await f.nav.setAccount('')
  assert.deepEqual(f.nav.apps.value,[]);assert.equal(f.nav.active.value,null);assert.equal(f.hash(),'#correio')
})
test('unknown, URL-like and new-tab hashes never fetch detail or launch a destination',async()=>{
  let count=0
  const f=fixture(async()=>{++count;return {apps:[sample,tab,{...sample,id:'bad',url:'javascript:void(0)'},{...sample,id:'local',url:'https://hub.example/settings'}]}})
  await f.nav.setAccount('test@company.example')
  assert.deepEqual(f.nav.apps.value.map(x=>x.id),['study','help'])
  for (const hash of ['#app/missing','#app/help','#app/https://other.example/','#app/%73tudy','#app/study?url=x','#app/bad','#app/local']){
    assert.equal(f.go(hash),true);assert.equal(f.hash(),'#correio');assert.equal(f.nav.active.value,null)
  }
  assert.equal(count,1)
})
test('late catalog cannot leak across accounts; history changes cancel pending embed details',async()=>{
  const list=deferred<Reply>(), detail=deferred<Reply>()
  let calls=0
  const f=fixture(id=>id?detail.promise:++calls===1?list.promise:Promise.resolve({apps:[tab]}))
  const old=f.nav.setAccount('first@company.example')
  await f.nav.setAccount('second@company.example')
  list.resolve({apps:[sample]});await old
  assert.deepEqual(f.nav.apps.value.map(x=>x.id),['help'])
  const g=fixture(id=>id?detail.promise:Promise.resolve({apps:[sample]}))
  await g.nav.setAccount('test@company.example');g.go('#app/study')
  assert.equal(g.nav.opening.value,true)
  g.go('#contatos');detail.resolve({apps:[sample]});await flush()
  assert.equal(g.nav.active.value,null);assert.equal(g.nav.opening.value,false);assert.equal(g.hash(),'#contatos')
})
test('revoked, downgraded, cross-id or unsafe detail falls back without mounting any frame',async()=>{
  for(const detail of [null,[tab],[{...sample,id:'other'}],[{...sample,mode:'new-tab' as const}],[{...sample,url:'https://hub.example/'}]]){
    const f=fixture(async id=>{if(id&&!detail)throw Error('404');return {apps:id?detail!:[sample]}})
    await f.nav.setAccount('test@company.example');f.go('#app/study');await flush()
    assert.equal(f.nav.active.value,null);assert.equal(f.hash(),'#correio');assert.deepEqual(f.nav.apps.value,[])
  }
})
test('external workspace confines its frame, always offers the safe direct link and keeps the mail composer mounted',()=>{
  const workspace=readFileSync(new URL('../app/components/HubExternalWorkspace.vue',import.meta.url),'utf8')
  assert.match(workspace,/<iframe[^>]+sandbox="allow-forms allow-scripts"/)
  assert.match(workspace,/:title="app.label" referrerpolicy="no-referrer"/)
  assert.match(workspace,/<a :href="app.url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"/)
  assert.doesNotMatch(workspace,/allow-same-origin|allow-top-navigation|allow-popups|postMessage|onload=|@load|allowfullscreen/)
  const shell=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
  assert.match(shell,/v-show="activeApp==='mail'"/)
  assert.match(shell,/:app-hidden="activeApp!=='mail'"/)
  assert.match(shell,/<LazyHubExternalWorkspace v-if="connected && externalApp"/)
})
