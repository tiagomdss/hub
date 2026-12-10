import {test} from 'node:test'
import assert from 'node:assert/strict'
import {publicImageUrl} from '../shared/mail-image-url.ts'
test('external image URLs reject private, link-local, alternate IP notation and credentials',()=>{
  for(const url of ['http://example.com/a','https://127.1/a','https://2130706433/a','https://0x7f000001/a','https://169.254.169.254/a','https://100.64.0.1/a','https://172.16.0.1/a','https://192.168.1.1/a','https://[::ffff:127.0.0.1]/a','https://printer.local/a','https://localhost./a','https://user:pass@example.com/a','https://example.com:8443/a'])assert.equal(publicImageUrl(url),null,url)
})
test('external image URLs preserve public HTTPS sources',()=>{
  assert.equal(publicImageUrl('https://cdn.example.com/logo.png?q=1'),'https://cdn.example.com/logo.png?q=1')
  assert.equal(publicImageUrl('https://8.8.8.8/a'),'https://8.8.8.8/a')
})
