import test from 'node:test'
import assert from 'node:assert/strict'
import {calendarEmail} from '../server/utils/calendar-email.ts'
import {cleanMailHtml} from '../server/utils/mail-html.ts'
import {calendarBrandAssets} from '../server/utils/calendar-brand-assets.ts'
test('invitation keeps safe colors, spacing and meeting button after sanitization',()=>{
  const html=calendarEmail('meeting','Equipe',[['Início','20/10/2026, 09:00'],['Fim','20/10/2026, 10:00'],['Horário','Brasília']],'https://meet.example.com/room')
  const safe=cleanMailHtml(html,'1',[],false).html
  assert.match(safe,/background-color:#edf3ff/)
  assert.match(safe,/#1556cf/)
  for(const asset of calendarBrandAssets){
    assert.ok(html.includes('src="cid:'+asset.cid+'"'))
    assert.deepEqual([...Buffer.from(asset.base64,'base64').subarray(0,8)],[137,80,78,71,13,10,26,10])
  }
  assert.match(html,/alt="Hub"/)
  assert.match(html,/alt="NTL Nova Tecnologia"/)
  assert.doesNotMatch(html,/127\.0\.0\.1|localhost/)
  assert.match(safe,/padding:28px 30px/)
  assert.match(safe,/max-width:640px/)
  assert.match(safe,/border-radius:16px/)
  assert.match(safe,/role="presentation"/)
  assert.match(safe,/Entrar na reunião/)
  assert.match(safe,/display:inline-block/)
})
test('visual styles do not enable active or overlay content',()=>{
  const safe=cleanMailHtml('<script>alert(1)</script><form>bad</form><a href="javascript:alert(1)" style="position:fixed;background-image:url(https://evil.example);padding:12px;color:#123456" onclick="alert(1)">Safe</a>','1',[],false).html
  assert.doesNotMatch(safe,/script|<form|javascript:|position:|background-image|onclick/)
  assert.match(safe,/padding:12px/)
})
