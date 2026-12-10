import {test} from 'node:test'
import assert from 'node:assert/strict'
import {directoryContact,checkedDirectoryUrl,directoryPageObjects} from '../server/utils/directory-model.ts'
const uuid='12345678-abcd-abcd-abcd-123456789abc'
test('supports explicitly empty UDM result pages without hiding malformed responses',()=>{
  assert.deepEqual(directoryPageObjects({_embedded:{},results:0}),[])
  assert.throws(()=>directoryPageObjects({_embedded:{},results:10}))
  assert.throws(()=>directoryPageObjects({}))
})
test('projects only professional contact fields and native immutable UUID',()=>{
  const contact=directoryContact({uuid,objectType:'users/user',dn:'private-dn',properties:{username:'tiago.martins',displayName:'tiago martins',mailPrimaryAddress:'Tiago@example.com',phone:['123'],password:'never-return',brCpf:'private',jpegPhoto:'large',departmentNumber:['TI']}})!
  assert.equal(contact.directoryId,uuid);assert.equal(contact.name,'Tiago Martins');assert.equal(contact.email,'tiago@example.com');assert.equal(contact.phone,'123');assert.equal(contact.readOnly,true)
  assert.doesNotMatch(JSON.stringify(contact),/private|password|jpegPhoto|brCpf/)
})
test('does not fabricate stable identifiers or list disabled accounts',()=>{
  const object={uuid,objectType:'users/user',properties:{mailPrimaryAddress:'a@example.com'}}
  assert.equal(directoryContact({...object,uuid:undefined}),null)
  assert.equal(directoryContact({...object,properties:{...object.properties,disabled:'all'}}),null)
})
test('HAL pagination stays on the exact users module and trusted HTTPS origin',()=>{
  const base=new URL('https://directory.example.com/univention/udm/')
  assert.equal(checkedDirectoryUrl(base,'users/user/?page=2').origin,base.origin)
  for(const link of ['https://evil.example/users/user/','/univention/udm/groups/group/','users/user/../../dns/','https://user:pass@directory.example.com/univention/udm/users/user/'])assert.throws(()=>checkedDirectoryUrl(base,link))
})
