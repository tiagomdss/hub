import {test} from 'node:test'
import assert from 'node:assert/strict'
import {corporateDirectoryAllowed} from '../shared/directory-access.ts'
test('ID NTL contacts are visible only to the configured exact authenticated domains',()=>{
  for(const domain of ['ntl.com.br','neeo.com.br','ativaar.com.br'])assert.equal(corporateDirectoryAllowed('Pessoa@'+domain.toUpperCase()),true)
  for(const email of ['a@gmail.com','a@ntl.com.br.evil.org','a@sub.ntl.com.br','a@fakentl.com.br','a@ntl.com.br@evil.org','a @ntl.com.br','a@ntl.com.br\n','not-an-email',null])assert.equal(corporateDirectoryAllowed(email),false)
  assert.equal(corporateDirectoryAllowed('a@ntl.com.br',''),false)
  assert.equal(corporateDirectoryAllowed('a@neeo.com.br','ntl.com.br'),false)
})
