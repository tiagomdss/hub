import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanMailHtml} from '../server/utils/mail-html.ts'
test('deeply nested forwarded HTML preserves text and inline signatures after local sanitization',()=>{
  const input='<div>'.repeat(260)+'<p>Prezado(a), Bom Dia!!!</p><ul><li>LINK DEDICADO</li><li>VOZ AVANÇADA</li></ul><img src="cid:signature" width="500" height="200"><script>alert(1)</script>'+'</div>'.repeat(260)
  const result=cleanMailHtml(input,'1',[{cid:'signature',part:'2'}],true)
  assert.match(result.html,/Prezado\(a\), Bom Dia!!!/)
  assert.match(result.html,/LINK DEDICADO/)
  assert.match(result.html,/VOZ AVANÇADA/)
  assert.match(result.html,/\/api\/mail\/image/)
  assert.doesNotMatch(result.html,/<script|alert\(1\)/)
})
