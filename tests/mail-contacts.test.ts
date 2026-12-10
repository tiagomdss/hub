import test from 'node:test'
import assert from 'node:assert/strict'
import {contactSuggestions} from '../server/utils/mail-contacts.ts'
test('normalizes individual suggestions and deduplicates case insensitive emails',()=>{
  assert.deepEqual(contactSuggestions([{email:'"Ana Silva" <ANA@example.com>',full:'Ana Silva'},{email:'ana@example.com'},{email:'javascript:evil'},{email:'a@example.com,b@example.com'}]),[{name:'Ana Silva',email:'ana@example.com'}])
})
test('limits results and ignores missing or unsafe addresses',()=>{
  assert.deepEqual(contactSuggestions(undefined),[])
  assert.deepEqual(contactSuggestions({email:'a@example.com\r\nBcc:b@example.com'}),[])
  assert.equal(contactSuggestions(Array.from({length:15},(_,i)=>({email:`user${i}@example.com` }))).length,8)
})
