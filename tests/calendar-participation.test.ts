import test from 'node:test'
import assert from 'node:assert/strict'
import {participationDetails,validateInviteReply} from '../server/utils/calendar-participation.ts'
test('participation distinguishes unanswered guests and prevents organizer or series replies',()=>{
  const comp={or:{a:'owner@example.com'},rsvp:1,at:[{a:'guest@example.com',ptst:'AC'},{a:'another@example.com'}]}
  const data=participationDetails(comp,'GUEST@example.com')
  assert.equal(data.canReply,true);assert.equal(data.replyRequested,true)
  assert.equal(data.ownParticipation,'AC');assert.equal(data.participants[1]?.status,'NE')
  assert.equal(participationDetails(comp,'owner@example.com').canReply,false)
  assert.equal(participationDetails(comp,'outsider@example.com').canReply,false)
  for(const extra of [{recur:{}},{status:'CANC'},{ex:1}])assert.equal(participationDetails({...comp,...extra},'guest@example.com').canReply,false)
})
test('invite reply accepts only confirmed supported responses and exact identifiers',()=>{
  const body={confirmed:true,id:'123',version:'a'.repeat(64),requestId:'12345678-1234-1234-1234-123456789012',verb:'ACCEPT'}
  for(const verb of ['ACCEPT','DECLINE','TENTATIVE'])assert.equal(validateInviteReply({...body,verb}).verb,verb)
  for(const extra of [{verb:'DELETE'},{confirmed:false},{id:'123,456'},{version:''},{requestId:''}])assert.throws(()=>validateInviteReply({...body,...extra}))
})
