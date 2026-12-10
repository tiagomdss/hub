import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chatText,chatUuid} from '../shared/chat.ts'
test('chat accepts plain text while rejecting empty, oversized and control-character payloads',()=>{
  assert.equal(chatText('  Olá\nEquipe! '),'Olá\nEquipe!')
  assert.equal(chatText('<script>alert(1)</script>'),'<script>alert(1)</script>')
  for(const value of [null,{},'', '  ','a'.repeat(8001),'hello\u0000'])assert.throws(()=>chatText(value))
  assert.equal(chatText('a'.repeat(8000)).length,8000)
  assert.throws(()=>chatText('a'.repeat(101),100))
})
test('chat IDs reject query arrays, SQL fragments and invalid UUIDs',()=>{
  assert.equal(chatUuid('12345678-1234-1234-abcd-123456789abc'),true)
  for(const id of [null,[],['12345678-1234-1234-abcd-123456789abc'],'1 OR 1=1','abc','12345678-1234-1234-abcd-123456789abz'])assert.equal(chatUuid(id),false)
})
