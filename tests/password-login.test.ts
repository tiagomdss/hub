import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {passwordLoginInput,passwordMailboxLogin} from '../server/utils/password-login.ts'
import {corporateDirectoryAllowed} from '../shared/directory-access.ts'

test('password login accepts any valid mailbox domain and delegates credentials only to Carbonio',async()=>{
  for(const email of ['synalplast@synalplast.com.br','person@another-company.example','tiago.martins@ntl.com.br']){
    const calls:string[]=[]
    const account=await passwordMailboxLogin(passwordLoginInput({email,password:'test-only'}),async(operation,payload,token)=>{
      calls.push(operation)
      if(operation==='AuthRequest'){assert.deepEqual(payload,{account:{by:'name',_content:email},password:'test-only'});return {authToken:{_content:'test-token'},lifetime:3600000}}
      assert.equal(token,'test-token');return {name:email}
    })
    assert.deepEqual(calls,['AuthRequest','GetInfoRequest'])
    assert.equal(account.email,email)
  }
})
test('aliases and uppercase sign-ins use the canonical identity confirmed by Carbonio',async()=>{
  const result=await passwordMailboxLogin(passwordLoginInput({email:'Alias@EXAMPLE.COM',password:'test-only'}),async operation=>operation==='AuthRequest'?{authToken:[{_content:'test-token'}]}:{name:'Actual@Example.com'})
  assert.equal(result.email,'actual@example.com')
})
test('bad credentials, missing token or invalid mailbox identity never produce a login',async()=>{
  const input=passwordLoginInput({email:'person@example.com',password:'test-only'})
  await assert.rejects(passwordMailboxLogin(input,async()=>{throw Object.assign(Error('Rejected'),{statusCode:401})}),{statusCode:401})
  await assert.rejects(passwordMailboxLogin(input,async()=>({})),{statusCode:502})
  await assert.rejects(passwordMailboxLogin(input,async operation=>operation==='AuthRequest'?{authToken:{_content:'test-token'}}:{name:'invalid'}),{statusCode:502})
  for(const body of [null,{email:'invalid',password:'x'},{email:'a@b.com',password:''},{email:'a@b.com',password:'x'.repeat(1025)}])assert.throws(()=>passwordLoginInput(body))
})
test('external mailbox login grants no corporate directory access and has no dependency on UDM',()=>{
  assert.equal(corporateDirectoryAllowed('synalplast@synalplast.com.br'),false)
  const endpoint=readFileSync(new URL('../server/api/mail/connect.post.ts',import.meta.url),'utf8')
  assert.doesNotMatch(endpoint,/directoryContacts|requireDirectoryMembership|udm|sso/i)
  assert.match(endpoint,/checkOrigin\(event\)/);assert.match(endpoint,/rateLimit\(/)
})
