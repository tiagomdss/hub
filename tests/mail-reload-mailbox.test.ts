import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import vm from 'node:vm'

const app=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
const handler=stripTypeScriptTypes(app.slice(app.indexOf('async function reloadMailbox()'),app.indexOf('async function connect()')))
const ref=<T>(value:T)=>({value})
function setup() {
  let pages=0
  let calls=0
  const ctx={email:ref('fixture@example.org'),connected:ref(true),folders:ref<unknown[]>([]),error:ref(''),loadSequence:0,load:async()=>{pages++;ctx.loadSequence++;ctx.error.value=''},
    $fetch:async()=>{if(++calls===1)throw Error('Folders temporarily unavailable');return [{id:'2',name:'Caixa de entrada'}]}}
  const reload=vm.runInNewContext(handler+';reloadMailbox',ctx) as ()=>Promise<void>
  return {ctx,reload,pages:()=>pages}
}
test('a folder failure does not block the initial inbox, and refresh retries both',async()=>{
  const {ctx,reload,pages}=setup()
  await reload()
  assert.equal(pages(),1);assert.match(ctx.error.value,/Não foi possível atualizar as pastas/)
  await reload()
  assert.equal(pages(),2);assert.equal(ctx.folders.value.length,1);assert.equal(ctx.error.value,'')
})
test('a pending folder response cannot replace the tree from a newer view or account',async()=>{
  const {ctx,reload}=setup()
  let finish!:(folders:unknown[])=>void
  ctx.$fetch=()=>new Promise(resolve=>{finish=resolve as typeof finish})
  const pending=reload()
  ctx.loadSequence++
  ctx.email.value='another-fixture@example.org'
  ctx.folders.value=[{id:'new'}]
  finish([{id:'old'}]);await pending
  assert.deepEqual(ctx.folders.value,[{id:'new'}])
})
test('session recovery and explicit refresh use the same resilient mailbox loader',()=>{
  assert.equal(app.match(/await reloadMailbox\(\)/g)?.length,2)
  assert.match(app,/@click="reloadMailbox">Atualizar/)
})
