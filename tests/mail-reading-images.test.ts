import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanMailHtml} from '../server/utils/mail-html.ts'
test('image dimensions and safe sizing styles survive sanitization',()=>{
  const result=cleanMailHtml('<img src="https://example.com/logo.png" width="120" height="40" style="width:120px;height:40px;position:fixed">','7',[],true)
  assert.match(result.html,/width="120"/)
  assert.match(result.html,/height="40"/)
  assert.match(result.html,/width:120px;height:40px/)
  assert.doesNotMatch(result.html,/position/)
})
test('inline images match encoded content identifiers without weakening URL checks',()=>{
  const safe=cleanMailHtml('<img src="cid:Image%40example.com">','7',[{cid:'image@example.com',part:'2.1'}],true)
  assert.match(safe.html,/\/api\/mail\/image\?id=7&amp;part=2.1/)
  assert.equal(safe.blockedImages,0)
  const blocked=cleanMailHtml('<img src="http://example.com/pixel"><img src="https://127.0.0.1/a">','7',[],true)
  assert.equal(blocked.blockedImages,2)
  assert.doesNotMatch(blocked.html,/<img|Imagem bloqueada/)
})
