import test from 'node:test'
import assert from 'node:assert/strict'
import {mailDragIds} from '../shared/mail-drag.ts'

test('individual messages do not need conversation lookup',async()=>{
  assert.deepEqual(await mailDragIds({id:'42'},'2',async()=>{throw Error('unexpected lookup')}),['42'])
})
test('grouped dragging resolves actual message IDs in the source folder',async()=>{
  const ids=await mailDragIds({id:'99',conversationId:'50'},'2',async(id,folder)=>{
    assert.equal(id,'50');assert.equal(folder,'2')
    return {messages:[{id:'42'},{id:'43'},{id:'42'}],more:false}
  })
  assert.deepEqual(ids,['42','43'])
})
test('incomplete or invalid conversations never produce a partial move',async()=>{
  for(const page of [{messages:[{id:'42'}],more:true},{messages:[],more:false},{messages:[{id:'-2'}],more:false}]){
    await assert.rejects(mailDragIds({id:'99',conversationId:'50'},'2',async()=>page))
  }
})
