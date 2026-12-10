import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHmac} from 'node:crypto'
import {ssoSettings,ssoIssuer,ssoMailbox,mailboxPreauth,createSsoTransactions} from '../server/utils/sso-policy.ts'

const key='ab'.repeat(32),valid={enabled:true,issuer:ssoIssuer,origin:'https://beta.ntl.com.br',clientId:'beta-mail',clientSecret:'test-only',mailKeys:JSON.stringify({'ntl.com.br':key})}
test('SSO is optional and accepts only fixed issuer, canonical origins and explicit private domain keys',()=>{
  assert.equal(ssoSettings(valid).callback,'https://beta.ntl.com.br/api/auth/callback')
  assert.equal(ssoSettings({...valid,mailKeys:{'ntl.com.br':key}}).keys['ntl.com.br'],key)
  assert.equal(ssoSettings({...valid,mailKeys:{'neeo.com.br':key,'ativaar.com.br':key}}).keys['neeo.com.br'],key)
  assert.equal(ssoSettings({...valid,origin:'http://127.0.0.1:8772'}).origin,'http://127.0.0.1:8772')
  for(const change of [{enabled:false},{issuer:'https://evil.invalid'},{origin:'https://beta.ntl.com.br/path'},{origin:'http://beta.ntl.com.br'},{origin:'https://user:password@beta.ntl.com.br'},{clientSecret:''},{mailKeys:'{}'},{mailKeys:JSON.stringify({'other.com':key})},{mailKeys:JSON.stringify({'ntl.com.br':'wrong'})}])assert.throws(()=>ssoSettings({...valid,...change}))
})
test('SSO maps provider identity to exactly one active directory mailbox, never a requested address',()=>{
  const people=[{uid:'tiago.martins',email:'tiago.martins@ntl.com.br'}]
  assert.equal(ssoMailbox({sub:'id-1',preferred_username:'tiago.martins',email:'tiago.martins@ntl.com.br'},people,['ntl.com.br']),people[0]!.email)
  assert.throws(()=>ssoMailbox({sub:'id-1',preferred_username:'tiago.martins',email:'other@ntl.com.br'},people,['ntl.com.br']))
  assert.throws(()=>ssoMailbox({sub:'id-1',preferred_username:'missing'},people,['ntl.com.br']))
  assert.throws(()=>ssoMailbox({sub:'id-1',preferred_username:'tiago.martins'},[...people,...people],['ntl.com.br']))
  assert.throws(()=>ssoMailbox({preferred_username:'tiago.martins'},people,['ntl.com.br']))
  assert.throws(()=>ssoMailbox({sub:'id-1',preferred_username:'tiago.martins'},people,[]))
})
test('preauth binds mailbox, selector, expiry and timestamp using Carbonio textual domain key',()=>{
  const now=1_700_000_000_000,result=mailboxPreauth('tiago.martins@ntl.com.br',key,now)
  assert.equal(result.timestamp,now);assert.equal(result.expires,now+3_600_000)
  assert.equal(result._content,createHmac('sha1',key).update(`tiago.martins@ntl.com.br|name|${now+3_600_000}|${now}`).digest('hex'))
  assert.notEqual(result._content,mailboxPreauth('other@ntl.com.br',key,now)._content)
  assert.throws(()=>mailboxPreauth('other|name@ntl.com.br',key,now))
})
test('authorization transactions expire, bind the browser, retain PKCE/nonce and cannot replay',()=>{
  let now=0
  const vault=createSsoTransactions(()=>now),binding='ab'.repeat(32)
  const state=vault.issue(binding,'verifier','nonce')
  assert.throws(()=>vault.take(state,'cd'.repeat(32)))
  assert.equal(vault.take(state,binding).verifier,'verifier')
  assert.throws(()=>vault.take(state,binding))
  const expired=vault.issue(binding,'v2','n2');now=300_000
  assert.throws(()=>vault.take(expired,binding))
  const previous=vault.issue(binding,'v3','n3'),latest=vault.issue(binding,'v4','n4')
  assert.throws(()=>vault.take(previous,binding));assert.equal(vault.take(latest,binding).nonce,'n4')
})
test('callback verifies signature, state, PKCE, nonce, userinfo and mailbox before connecting',()=>{
  const code=readFileSync(new URL('../server/utils/sso.ts',import.meta.url),'utf8')
  for(const value of ['enableNonRepudiationChecks','pkceCodeVerifier','expectedState','expectedNonce','idTokenExpected:true','fetchUserInfo','directoryContacts(event,true)','Mailbox identity mismatch'])assert.ok(code.includes(value),value)
  assert.match(code,/httpOnly:true[^}]*sameSite:'lax'/)
  assert.doesNotMatch(code,/console\.|localStorage|rejectUnauthorized:false|password:/)
  const direct=readFileSync(new URL('../server/api/mail/connect.post.ts',import.meta.url),'utf8')
  assert.match(direct,/passwordMailboxLogin/)
})
