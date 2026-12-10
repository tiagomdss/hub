import test from 'node:test'
import assert from 'node:assert/strict'
import {mailCorrespondent} from '../shared/mail-correspondent.ts'
import {messageSummary,conversationSummary} from '../server/utils/mail-model.ts'

const message={id:1,e:[{t:'f',p:'Tiago Martins',a:'tiago@example.com'},{t:'t',p:'Ana Silva',a:'ana@example.com'},{t:'t',a:'outro@example.com'}]}
test('sent rows show recipients without replacing the real sender',()=>{
  const summary=messageSummary(message)
  assert.equal(summary.sender,'Tiago Martins')
  assert.equal(mailCorrespondent(summary,'5'),'Para: Ana Silva, outro@example.com')
  for(const folder of ['2','3','4','6','256'])assert.equal(mailCorrespondent(summary,folder),'Tiago Martins')
})
test('grouped sent rows preserve recipient metadata',()=>{
  const summary=conversationSummary({...message,id:42,m:[{id:1}],n:2})
  assert.equal(summary.conversationId,'42')
  assert.equal(mailCorrespondent(summary,'5'),'Para: Ana Silva, outro@example.com')
})
test('missing recipients never fall back to the sender in sent mail',()=>{
  assert.equal(mailCorrespondent({sender:'Tiago Martins'},'5'),'Para: Destinatário não informado')
  assert.equal(mailCorrespondent({sender:'Tiago',to:[{name:' ',address:'ana@example.com'}]},'5'),'Para: ana@example.com')
  assert.equal(messageSummary({id:1,e:{t:'t',a:'ana@example.com'}}).to[0]!.address,'ana@example.com')
})
