import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cleanMailHtml} from '../server/utils/mail-html.ts'
test('preserves authored centering and horizontal auto margins',()=>{
  const html=cleanMailHtml('<center><table align="center" width="600" style="margin-left:auto;margin-right:auto"><tr><td align="left">Texto</td></tr></table></center>','1',[],false).html
  assert.match(html,/<center>/)
  assert.match(html,/<table[^>]*align="center"/)
  assert.match(html,/margin-left:auto/)
  assert.match(html,/margin-right:auto/)
  assert.match(html,/<td align="left">Texto/)
})
