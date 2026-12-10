import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { generateHTML, generateJSON } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import { MailSpan, MailStyles, MailStyledText, MailStyledBlock } from '../app/utils/mail-editor-formatting.ts'
import { outgoingHtml, draftEditorHtml, composeMime } from '../server/utils/mail-rich.ts'
import { signatures } from '../server/utils/mail-signatures.ts'

const { JSDOM } = createRequire(import.meta.url)('jsdom')
const dom = new JSDOM('<!doctype html><html><body></body></html>')
Object.defineProperties(globalThis, {
  window: { value: dom.window, configurable:true },
  document: { value: dom.window.document, configurable:true },
})
const extensions = [StarterKit.configure({link:{protocols:['https','mailto','tel']}}),
  Image.configure({inline:true}), TableKit, MailStyles, MailSpan, MailStyledText, MailStyledBlock]
const fixture = `<table role="presentation" width="480" style="width:480px;max-width:100%;border-collapse:separate;border-spacing:0;border:1px solid rgb(224, 230, 232);border-radius:36px;background-color:rgb(255, 255, 255)"><tr>
<td style="padding:22px 20px;border-radius:35px 0px 0px 35px;background-color:rgb(255, 255, 255)">
<div style="font-size:18px;line-height:24px;font-weight:bold;color:#172d38;margin:0 0 5px">Nome de Teste</div>
<div style="font-size:13px;line-height:19px;color:#53636c;margin:0 0 12px">Cargo de teste</div>
<div style="font-size:12px;line-height:20px"><a href="mailto:teste@ntl.com.br" style="color:#175b70;text-decoration:none">teste@ntl.com.br</a><br><a href="tel:1133334444">Telefone</a></div></td>
<td style="width:120px;padding:16px 8px;border-left:1px solid rgb(224, 230, 232);border-radius:0px 35px 35px 0px;vertical-align:middle"><img src="https://assinatura.ntl.com.br/ntl-calm.gif" width="104" height="57" style="display:block;width:104px;height:57px;border:0;background-color:#ffffff"></td>
</tr></table>`

function check(html:string) {
  assert.match(html, /border-radius:36px/)
  assert.match(html, /padding:22px 20px/)
  assert.match(html, /border-radius:35px 0px 0px 35px/)
  assert.match(html, /border-left:1px solid rgb\(224, 230, 232\)/)
  assert.match(html, /role="presentation"/)
  assert.match(html, /font-size:18px/)
  assert.match(html, /line-height:24px/)
  assert.match(html, /color:(?:#175b70|rgb\(23, 91, 112\))/)
  assert.match(html, /href="tel:1133334444"/)
  assert.match(html, /display:block/)
  assert.match(html, /ntl-calm\.gif/)
}

test('signature styles survive paste, save, server reload, re-edit and MIME serialization', () => {
  let html=fixture
  for(let cycle=0;cycle<3;cycle++) {
    html=generateHTML(generateJSON(html,extensions),extensions)
    html=outgoingHtml(html)
    html=signatures({signature:{id:'test',name:'Test',content:{type:'text/html',_content:html}}})[0]!.html
    html=draftEditorHtml(html,'test',[])
    check(html)
  }
  check(composeMime('Teste',html)[0]!.mp![1]!.content._content)
})

test('layout allowlist still rejects executable CSS, scripts and unsafe links', () => {
  const html=outgoingHtml('<div onclick="bad()" style="position:fixed;background-image:url(https://bad.test);padding:expression(bad());border-radius:36px;color:#123456"><script>bad()</script><a href="javascript:bad()" style="color:#123456">Link</a><img src="http://127.0.0.1/x" onerror="bad()"></div>')
  assert.doesNotMatch(html,/onclick|onerror|position:|background-image|expression|<script|javascript:|127\.0\.0\.1/)
  assert.match(html,/border-radius:36px/)
})
