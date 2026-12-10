import test from 'node:test'
import assert from 'node:assert/strict'
import {simpleParser} from 'mailparser'
import {cleanMailHtml} from '../server/utils/mail-html.ts'
test('original MIME retains nested HTML text and does not turn CID images into data URLs',async()=>{
  const raw='MIME-Version: 1.0\r\nContent-Type: text/html; charset=utf-8\r\n\r\n'+'<div>'.repeat(260)+'<p>Prezado(a), Bom Dia!!!</p><p>LINK DEDICADO</p><img src="cid:sig"><script>alert(1)</script>'+'</div>'.repeat(260)
  const parsed=await simpleParser(raw,{skipHtmlToText:true,skipTextToHtml:true,skipImageLinks:true})
  const safe=cleanMailHtml(parsed.html||'','7',[{cid:'sig',part:'2'}],false)
  assert.match(safe.html,/Prezado\(a\), Bom Dia!!!/)
  assert.match(safe.html,/LINK DEDICADO/)
  assert.match(safe.html,/\/api\/mail\/image/)
  assert.doesNotMatch(safe.html,/<script|data:/)
})
