import {test} from 'node:test'
import assert from 'node:assert/strict'
import {corporateAvatarUrl,avatarImageType} from '../server/utils/avatar-policy.ts'
const contact={uid:'person.name',email:'person.name@ntl.com.br',directoryId:'12345678-abcd-abcd-abcd-123456789abc'}
test('avatar lookup requires an explicit verified template and stays on the trusted TLS host',()=>{
  assert.equal(corporateAvatarUrl('https://avatar.ntl.com.br/photos/{uid}.jpg',contact).href,'https://avatar.ntl.com.br/photos/person.name.jpg')
  assert.equal(corporateAvatarUrl('https://avatar.ntl.com.br/{email}',contact).pathname,'/person.name%40ntl.com.br')
  for(const template of ['', 'https://evil.example/{uid}','http://avatar.ntl.com.br/{uid}','https://avatar.ntl.com.br:8443/{uid}','https://user:pass@avatar.ntl.com.br/{uid}','https://avatar.ntl.com.br/static.jpg','https://avatar.ntl.com.br/{unknown}'])assert.throws(()=>corporateAvatarUrl(template,contact))
})
test('avatar proxy accepts raster signatures, never SVG or HTML',()=>{
  assert.equal(avatarImageType(Buffer.from('<svg onload="bad()"></svg>')),null)
  assert.equal(avatarImageType(Buffer.from('<html>not an image</html>')),null)
  assert.equal(avatarImageType(Buffer.from([255,216,255,0,0,0,0,0,0,0,0,0])),'image/jpeg')
  assert.equal(avatarImageType(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0])),'image/png')
})
