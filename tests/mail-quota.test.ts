import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mailQuota} from '../server/utils/mail-quota.ts'
test('quota distinguishes unavailable, unlimited and finite limits',()=>{
  assert.deepEqual(mailQuota({}),{used:null,limit:null,unlimited:false,percent:null})
  assert.deepEqual(mailQuota({used:10,attrs:{attr:{name:'zimbraMailQuota',_content:'0'}}}),{used:10,limit:0,unlimited:true,percent:null})
  assert.equal(mailQuota({used:{_content:'150'},attrs:{attr:[{name:'zimbraMailQuota',_content:'100'}]}}).percent,100)
  assert.equal(mailQuota({used:-1}).used,null)
  assert.equal(mailQuota({used:50,attrs:{_attrs:{zimbraMailQuota:'100'}}}).percent,50)
})
