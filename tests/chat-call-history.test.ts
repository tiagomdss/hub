import {test} from 'node:test'
import assert from 'node:assert/strict'
import {callHistoryStatus,type ChatCallHistory} from '../shared/chat-calls.ts'
const call:ChatCallHistory={id:'id',room:'room',title:'Pessoa',kind:'direct',video:false,outgoing:false,started:'2026-10-20T12:00:00Z',accepted:null,ended:null,reason:null,response:'invited',ringUntil:'2026-10-20T12:00:45Z',expires:'2026-10-20T12:00:45Z',ongoing:false}
test('history distinguishes incoming missed calls from outgoing unanswered calls',()=>{
  const now=Date.parse('2026-10-20T12:01:00Z')
  assert.deepEqual(callHistoryStatus(call,now),{label:'Perdida',missed:true})
  assert.deepEqual(callHistoryStatus({...call,outgoing:true},now),{label:'Não atendida',missed:false})
  assert.equal(callHistoryStatus({...call,response:'declined'},now).label,'Recusada')
  assert.equal(callHistoryStatus({...call,reason:'cancelled'},now).label,'Cancelada')
})
test('accepted signaling never claims validated media or fabricates duration',()=>{
  assert.equal(callHistoryStatus({...call,accepted:call.started,ongoing:true}).label,'Aceita')
  assert.equal(callHistoryStatus({...call,accepted:call.started}).label,'Interrompida')
  assert.equal(callHistoryStatus({...call,accepted:call.started,ended:call.started}).label,'Encerrada')
})
