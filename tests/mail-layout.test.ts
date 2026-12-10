import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hasMailLayout} from '../shared/mail-layout.ts'
import {calendarEmail} from '../server/utils/calendar-email.ts'
test('preserves calendar and newsletter layouts instead of overwriting their colors',()=>{
  assert.equal(hasMailLayout(calendarEmail('meeting','Reunião',[],'')),true)
  assert.equal(hasMailLayout('<table role="presentation"><tr><td>Message</td></tr></table>'),true)
  assert.equal(hasMailLayout('<div style="background-color:#087f8c;color:white">Meeting</div>'),true)
  assert.equal(hasMailLayout('<div bgcolor="#ffffff">Message</div>'),true)
})
test('simple HTML can still receive reading typography',()=>{
  assert.equal(hasMailLayout('<p>Bom dia.</p><blockquote>Histórico</blockquote>'),false)
  assert.equal(hasMailLayout('<pre>Mensagem simples</pre>'),false)
})
