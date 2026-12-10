import {test} from 'node:test'
import assert from 'node:assert/strict'
import {AccessToken,TokenVerifier} from 'livekit-server-sdk'
import {chatCallGrant,checkedMediaUrl} from '../server/utils/chat-call-policy.ts'
const room='12345678-1234-1234-abcd-123456789abc'
test('call grants are restricted to one conversation without management or data privileges',()=>{
  const grant=chatCallGrant(room)
  assert.equal(grant.room,'hub-chat-'+room)
  assert.equal(grant.roomJoin,true)
  for(const flag of ['roomAdmin','roomCreate','roomList','roomRecord','canPublishData','canUpdateOwnMetadata'] as const)assert.equal(grant[flag],false)
  for(const input of [null,{},[],room+'/other','any-room'])assert.throws(()=>chatCallGrant(input))
})
test('media URL accepts plaintext only on loopback and rejects embedded credentials',()=>{
  assert.equal(checkedMediaUrl('ws://127.0.0.1:7880'),'ws://127.0.0.1:7880')
  assert.equal(checkedMediaUrl('wss://calls.example.org'),'wss://calls.example.org')
  for(const url of ['ws://172.20.10.23:7880','http://localhost:7880','wss://user:pass@calls.example.org','wss://calls.example.org/?token=abc','wss://calls.example.org/#key','wss://calls.example.org/admin'])assert.throws(()=>checkedMediaUrl(url))
})
test('signed participant token expires quickly and cannot authorize another conversation',async()=>{
  const secret='test-only-'.padEnd(64,'x'),key='synthetic-key',identity='87654321-1234-1234-abcd-123456789abc'
  const token=new AccessToken(key,secret,{identity,name:'Synthetic user',ttl:90});token.addGrant(chatCallGrant(room))
  const jwt=await token.toJwt(),decoded=await new TokenVerifier(key,secret).verify(jwt)
  assert.equal(decoded.sub,identity)
  assert.equal(decoded.video?.room,'hub-chat-'+room)
  assert.equal(decoded.video?.roomAdmin,false)
  assert.ok(decoded.exp!-decoded.nbf!<=90)
  await assert.rejects(()=>new TokenVerifier(key,'wrong-key'.padEnd(64,'z')).verify(jwt))
})
