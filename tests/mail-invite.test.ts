import test from 'node:test'
import assert from 'node:assert/strict'
import {mailInviteReference} from '../server/utils/mail-invite.ts'
test('mail RSVP derives event identity from native invite, never message HTML',()=>{
  assert.deepEqual(mailInviteReference({inv:{calItemId:'42',comp:{uid:'event',method:'REQUEST'}}}),{id:'42',uid:'event'})
  assert.deepEqual(mailInviteReference({inv:[{comp:[{apptId:'43',uid:'other',method:'REQUEST'}]}]}),{id:'43',uid:'other'})
  for(const message of [{html:'<a href="/reply?id=42">Accept</a>'},{inv:{calItemId:'42',comp:{uid:'event',method:'CANCEL'}}},{inv:{calItemId:'42,43',comp:{uid:'event'}}},{inv:{calItemId:'42',comp:{}}}])assert.equal(mailInviteReference(message),null)
})
