import test from 'node:test'
import assert from 'node:assert/strict'
import { conversationSummary } from '../server/utils/mail-model.ts'
test('conversation summary uses server IDs and unread totals, not subject grouping', () => {
  const value=conversationSummary({id:'123',n:4,u:2,su:'Mesmo assunto',m:[{id:'456'}]})
  assert.equal(value.conversationId,'123')
  assert.equal(value.id,'456')
  assert.equal(value.count,4)
  assert.equal(value.unread,true)
})
test('virtual single-message conversation opens its message directly', () => {
  const value=conversationSummary({id:'-789',n:1,u:0})
  assert.equal(value.conversationId,undefined)
  assert.equal(value.id,'789')
  assert.equal(value.unread,false)
})
