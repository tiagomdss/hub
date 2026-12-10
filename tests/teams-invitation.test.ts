import test from 'node:test'
import assert from 'node:assert/strict'
import {teamsInvitation} from '../shared/teams-invitation.ts'
test('extracts Teams join and credentials without changing surrounding description',()=>{
 const text='Pauta da equipe\n________\nReunião do Microsoft Teams\nIngressar: https://teams.microsoft.com/meet/123?p=sample\nID da Reunião: 123 456\nSenha: demo'
 assert.deepEqual(teamsInvitation(text),{join:'https://teams.microsoft.com/meet/123?p=sample',id:'123 456',passcode:'demo',intro:'Pauta da equipe'})
})
test('refuses lookalike hosts, credentials and unrelated URLs',()=>{
 for(const url of ['https://teams.microsoft.com.evil.test/meet/123','https://user:secret@teams.microsoft.com/meet/123','https://example.com/meet/123','javascript:alert(1)'])assert.equal(teamsInvitation('Reunião do Microsoft Teams\nIngressar: '+url),null)
 assert.equal(teamsInvitation('Descrição comum'),null)
})
