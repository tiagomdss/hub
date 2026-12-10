import { test } from 'node:test'
import assert from 'node:assert/strict'
import { outgoingHtml,composeMime,draftEditorHtml } from '../server/utils/mail-rich.ts'
import { htmlText } from '../server/utils/mail-model.ts'
test('sends HTML and plain-text alternatives together',()=>{
  const parts=composeMime('Ola','<p><strong>Ola</strong></p>')
  assert.equal(parts[0]?.ct,'multipart/alternative')
  assert.deepEqual(parts[0]?.mp?.map(p=>p.ct),['text/plain','text/html'])
})
test('outgoing HTML preserves formatting but strips execution and unsafe images',()=>{
  const result=outgoingHtml('<p><strong>Ola</strong><a href="javascript:alert(1)">x</a></p><script>alert(2)</script><img src="http://127.0.0.1/private"><form><input></form>')
  assert.match(result,/<strong>Ola<\/strong>/)
  assert.doesNotMatch(result,/<script|<img|<form|<input|javascript:/)
})
test('drafts preserve tables, image references and safe inline styling',()=>{
  const source='<table><tr><td colspan="2"><span style="color:#123456">Texto</span><img src="cid:logo" width="120"></td></tr></table>'
  const output=outgoingHtml(source)
  assert.match(output,/<table>/)
  assert.match(output,/colspan="2"/)
  assert.match(output,/src="cid:logo"/)
  assert.match(output,/color:#123456/)
  const editor=draftEditorHtml(source,'123',[{cid:'logo',part:'2'}])
  assert.match(editor,/data-ntl-source="cid:logo"/)
  assert.match(editor,/\/api\/mail\/image\?id=123/)
  assert.doesNotMatch(outgoingHtml('<img src="data:image/svg+xml,evil" onerror="alert(1)">'),/onerror|<img/)
})
test('plain send remains supported and HTML MIME charset is recognized',()=>{
  assert.equal(composeMime('Ola')[0]?.ct,'text/plain')
  assert.equal(htmlText({mp:[{ct:'text/html; charset=utf-8',content:{_content:'<b>Ola</b>'}}]}),'<b>Ola</b>')
})
