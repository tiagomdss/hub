import {test} from 'node:test'
import assert from 'node:assert/strict'
import {personalContact,validatePersonalContact} from '../server/utils/mail-addressbook.ts'
import {isCorporateContact} from '../shared/contact-policy.ts'
test('corporate domain policy protects primary and secondary contact addresses',()=>{
  assert.equal(isCorporateContact(' Tiago.Martins@NTL.COM.BR '),true)
  assert.equal(isCorporateContact('ana@notntl.com.br'),false)
  assert.equal(isCorporateContact('ana@ntl.com.br.example.com'),false)
  assert.equal(personalContact({id:'1',l:'7',_attrs:{email:'ana@example.com',email2:'ana@ntl.com.br'}})?.readOnly,true)
  assert.throws(()=>validatePersonalContact({confirmed:true,name:'Ana',email:'ana@NTL.COM.BR',phone:'',company:'',requestId:'12345678-1234-1234-1234-123456789012'}),/LDAP/)
})
test('personal address book rejects shared folders and groups',()=>{
  assert.equal(personalContact({id:'1',l:'other:7'}),null)
  assert.equal(personalContact({id:'1',l:'7',a:[{n:'type',_content:'group'}]}),null)
  const result=personalContact({id:'1',l:'7',a:[{n:'fullName',_content:'Ana'},{n:'email',_content:'ana@example.com'}]})
  assert.equal(result?.name,'Ana');assert.equal(result?.version.length,64)
  assert.equal(personalContact({id:'2',l:'7',_attrs:{fullName:'Bia',email:'bia@example.com'}})?.name,'Bia')
})
test('contact writes validate confirmation, bounded fields and version',()=>{
  const valid={confirmed:true,name:'Ana',email:'ana@example.com',phone:'',company:'',requestId:'12345678-1234-1234-1234-123456789012'}
  assert.equal(validatePersonalContact(valid).fields.name,'Ana')
  for(const change of [{confirmed:false},{email:'invalid'},{name:'A\nB'},{id:'other:7'},{id:'7',version:'invalid'}])assert.throws(()=>validatePersonalContact({...valid,...change}))
})
