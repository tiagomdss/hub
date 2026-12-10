import test from 'node:test'
import assert from 'node:assert/strict'
import {spamSenderTarget,spamSenderNotice} from '../shared/mail-spam-senders.ts'

test('spam transitions swap sender lists, but unrelated actions do not',()=>{
  assert.equal(spamSenderTarget('spam','2'),'blocked')
  assert.equal(spamSenderTarget('move','2','4'),'blocked')
  assert.equal(spamSenderTarget('move','4','2'),'allowed')
  assert.equal(spamSenderTarget('notSpam','4'),'allowed')
  assert.equal(spamSenderTarget('notSpam','2'),undefined)
  assert.equal(spamSenderTarget('move','4','4'),undefined)
  assert.equal(spamSenderTarget('move','2','256'),undefined)
  assert.equal(spamSenderTarget('trash','4','3'),undefined)
  assert.equal(spamSenderTarget('move','4','3'),undefined)
  assert.match(spamSenderNotice('allowed'),/contornar o filtro/)
})
