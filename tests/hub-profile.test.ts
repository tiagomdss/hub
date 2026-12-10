import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hubProfile,directoryProfile} from '../server/utils/hub-profile.ts'

test('profile matches only a unique authenticated email, never a similar login',()=>{
  const profile=hubProfile({},'person@ntl.com.br')
  const person={email:'PERSON@ntl.com.br',name:'Pessoa do Diretório',directoryId:'123'}
  assert.equal(directoryProfile(profile,'person@ntl.com.br',[person],false).name,person.name)
  assert.equal(directoryProfile(profile,'other@ntl.com.br',[person],true),profile)
  assert.equal(directoryProfile(profile,'person@ntl.com.br',[person,person],true),profile)
})

test('directory photos use the authenticated proxy only when configured',()=>{
  const profile=hubProfile({},'person@ntl.com.br')
  const contacts=[{email:'person@ntl.com.br',name:'Pessoa',directoryId:'123'}]
  assert.equal(directoryProfile(profile,'person@ntl.com.br',contacts,false).photo,null)
  assert.equal(directoryProfile(profile,'person@ntl.com.br',contacts,true).photo,'/api/directory/avatar/123')
})
