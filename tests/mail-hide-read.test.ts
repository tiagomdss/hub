import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'
import { computed, ref, watch, nextTick } from 'vue'
import { mailPageLabel } from '../shared/mail-page-label.ts'

// Run the actual component's reactive filter, pagination and request builder.
const app = readFileSync(new URL('../app/app.vue', import.meta.url), 'utf8')
const block = app.slice(app.indexOf('const showReadHere ='), app.indexOf('let loadSequence'))
const handlers = stripTypeScriptTypes(block) +
  '\n;({toggleReadVisibility,canToggleRead,unreadOnly,pageSummary,fetchMessagePage,applyMessagePage})'
function setup(){
  const queries:Record<string,string>[] = [], loads:{keepReader:boolean}[] = []
  const ctx:any = {
    ref, computed, watch, mailPageLabel,
    folder:ref('2'), connected:ref(true), email:ref('qa@example.test'),
    appliedFilters:ref({unread:false,attachment:false}), mailPreferences:ref({hideRead:false,grouped:false}),
    appliedSearch:ref(''), appliedField:ref('all'), offset:ref(30), more:ref(true),
    messages:ref([{id:'1'}]), folders:ref([{id:'2',total:90}]), searchActive:ref(false),
    loadSequence:0, load:(opts:{keepReader:boolean})=>loads.push(opts),
    $fetch:async (path:string,{query}:any)=>{
      assert.equal(path,'/api/mail/messages')
      queries.push(query)
      return {messages:[{id:'1'}],more:true}
    }
  }
  return {ctx,queries,loads,...vm.runInNewContext(handlers,ctx)}
}
test('unread applies before paging, with search and grouping, without showing unfiltered totals',async()=>{
  const {ctx,queries,loads,pageSummary,fetchMessagePage} = setup()
  await fetchMessagePage()
  assert.equal(queries[0].unread,'0')
  assert.equal(pageSummary.value,'Mensagens 31–31 de 90')
  ctx.mailPreferences.value.hideRead=true
  await nextTick()
  assert.equal(ctx.offset.value,0)
  assert.equal(loads[0].keepReader,true)
  assert.equal(pageSummary.value,'Mensagens 1–1')
  ctx.mailPreferences.value.grouped=true
  ctx.appliedSearch.value='teste'
  ctx.appliedFilters.value.attachment=true
  await nextTick()
  await fetchMessagePage()
  assert.equal(loads[1].keepReader,false)
  assert.equal(queries[1].unread,'1')
  assert.equal(queries[1].grouped,'1')
  assert.equal(queries[1].attachment,'1')
  assert.equal(queries[1].q,'teste')
  assert.equal(pageSummary.value,'Conversas 1–1')
})
test('temporary show-read is scoped to the account and folder; explicit unread searches still win',()=>{
  const {ctx,canToggleRead,unreadOnly,toggleReadVisibility}=setup()
  ctx.mailPreferences.value.hideRead=true
  toggleReadVisibility()
  assert.equal(unreadOnly.value,false)
  assert.equal(ctx.mailPreferences.value.hideRead,true)
  ctx.appliedFilters.value.unread=true
  assert.equal(unreadOnly.value,true)
  assert.equal(canToggleRead.value,false)
  ctx.appliedFilters.value.unread=false
  ctx.email.value='new@example.test'
  assert.equal(unreadOnly.value,true)
  toggleReadVisibility()
  ctx.connected.value=false
  ctx.connected.value=true
  assert.equal(unreadOnly.value,true)
  toggleReadVisibility()
  ctx.folder.value='12'
  assert.equal(unreadOnly.value,true)
  for(const id of ['5','6']){
    ctx.folder.value=id
    assert.equal(canToggleRead.value,false)
    assert.equal(unreadOnly.value,false)
    ctx.appliedFilters.value.unread=true
    assert.equal(unreadOnly.value,true)
    ctx.appliedFilters.value.unread=false
  }
})
test('an emptied unread page goes back once, but stale requests cannot change the active page',async()=>{
  const {ctx,fetchMessagePage,applyMessagePage}=setup()
  ctx.mailPreferences.value.hideRead=true
  await nextTick()
  ctx.offset.value=30
  const offsets:number[]=[]
  ctx.$fetch=async (_path:string,{query}:any)=>{
    offsets.push(query.offset)
    return {messages:query.offset?[]:[{id:'42'}],more:false}
  }
  const page=await fetchMessagePage()
  assert.deepEqual(offsets,[30,0])
  assert.equal(ctx.offset.value,30)
  applyMessagePage(page)
  assert.equal(ctx.offset.value,0)
  assert.equal(ctx.messages.value[0].id,'42')
  ctx.offset.value=30
  const obsolete=fetchMessagePage()
  ctx.loadSequence++
  await obsolete
  assert.deepEqual(offsets,[30,0,30])
})
