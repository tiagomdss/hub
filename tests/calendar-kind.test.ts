import test from 'node:test'
import assert from 'node:assert/strict'
import {calendarKind} from '../shared/calendar-kind.ts'
test('meeting title fallback respects explicit calendar classification',()=>{
  assert.equal(calendarKind(undefined,'Reunião semanal de fiscalização NTL'),'meeting')
  assert.equal(calendarKind([], 'REUNIAO de equipe'),'meeting')
  assert.equal(calendarKind(undefined,'Acompanhamento'),'appointment')
  assert.equal(calendarKind([{_content:'Hub NTL: Lembrete'}],'Reunião'),'reminder')
  assert.equal(calendarKind(['Hub NTL: Compromisso'],'Reunião'),'appointment')
})
