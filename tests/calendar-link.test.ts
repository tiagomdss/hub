import test from 'node:test'
import assert from 'node:assert/strict'
import {calendarMeetingLink,calendarDescription} from '../server/utils/calendar-link.ts'
test('meeting links and descriptions support HTML and array SOAP fields',()=>{
  const comp={descHtml:[{_content:'<p>Encontro da equipe</p><a href="https://teams.microsoft.com/l/meetup-join/example?x=1&amp;y=2">Entrar</a>'}]}
  assert.equal(calendarMeetingLink(comp),'https://teams.microsoft.com/l/meetup-join/example?x=1&y=2')
  assert.match(calendarDescription(comp),/Encontro da equipe/)
  assert.equal(calendarDescription({desc:[{_content:'Descrição original'}]}),'Descrição original')
  assert.equal(calendarMeetingLink({desc:'Veja https://meet.google.com/abc-defg-hij'}),'https://meet.google.com/abc-defg-hij')
  assert.equal(calendarMeetingLink({descHtml:'<a href="https://teams.microsoft.com.evil.example/path">Teams</a>'}), '')
  assert.equal(calendarMeetingLink({url:'javascript:alert(1)'}),'')
})
