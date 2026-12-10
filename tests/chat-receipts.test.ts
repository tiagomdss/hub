import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chatReceipt,canMarkChatRead} from '../shared/chat.ts'
test('pending and uncertain sends never appear confirmed',()=>{
  assert.equal(chatReceipt({pending:'sending',recipientCount:1,readCount:1}).state,'sending')
  assert.equal(chatReceipt({pending:'uncertain'}).state,'uncertain')
  assert.equal(chatReceipt({}).state,'delivered')
})
test('direct read confirmation requires an actual recipient watermark',()=>{
  assert.equal(chatReceipt({recipientCount:1,readCount:0}).state,'delivered')
  assert.equal(chatReceipt({recipientCount:1,readCount:1}).state,'read')
  assert.equal(chatReceipt({recipientCount:0,readCount:0}).state,'delivered')
})

test('server persistence confirms delivery even with an offline recipient',()=>{
  assert.equal(chatReceipt({recipientCount:1,deliveredCount:0,readCount:0}).state,'delivered')
  assert.equal(chatReceipt({recipientCount:1,deliveredCount:1,readCount:0}).state,'delivered')
  assert.equal(chatReceipt({recipientCount:1,deliveredCount:1,readCount:1}).state,'read')
  assert.equal(chatReceipt({recipientCount:3,deliveredCount:2,readCount:1}).state,'delivered')
  assert.equal(chatReceipt({recipientCount:3,deliveredCount:3,readCount:2}).state,'delivered')
  assert.equal(chatReceipt({pending:'sending',recipientCount:1,deliveredCount:1}).state,'sending')
})
test('groups show partial counts and turn blue only after everyone reads',()=>{
  assert.deepEqual(chatReceipt({recipientCount:3,readCount:2}),{state:'delivered',label:'Disponível no servidor · 2 de 3 leram',read:2,total:3})
  assert.equal(chatReceipt({recipientCount:3,readCount:3}).state,'read')
})
test('hidden, unfocused or scrolled-up conversations are not marked read',()=>{
  const all={active:true,visible:true,focused:true,atBottom:true}
  assert.equal(canMarkChatRead(all),true)
  for(const key of Object.keys(all) as (keyof typeof all)[])assert.equal(canMarkChatRead({...all,[key]:false}),false)
})
