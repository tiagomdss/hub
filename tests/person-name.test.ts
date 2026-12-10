import {test} from 'node:test'
import assert from 'node:assert/strict'
import {displayPersonName} from '../shared/person-name.ts'
test('capitalizes name initials and preserves Portuguese particles',()=>{
  assert.equal(displayPersonName('tiago martins'),'Tiago Martins')
  assert.equal(displayPersonName('josé da silva'),'José da Silva')
  assert.equal(displayPersonName('ana-maria d’ávila'),'Ana-Maria D’Ávila')
})
test('does not change emails, acronyms or intentional existing capitalization',()=>{
  for(const name of ['tiago.martins@ntl.com.br','NTL','Udemy','McDonald',''])assert.equal(displayPersonName(name),name)
  assert.equal(displayPersonName('equipe NTL'),'Equipe NTL')
})
