import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanMailHtml } from '../server/utils/mail-html.ts'
import { folderName } from '../server/utils/mail-model.ts'
test('translates only system folder identities', () => {
  assert.equal(folderName('2', 'Inbox'), 'Caixa de entrada')
  assert.equal(folderName('4', 'Junk'), 'Spam')
  assert.equal(folderName('123', 'Inbox'), 'Inbox')
})
test('removes scripts, forms, handlers, CSS resources and tracking by default', () => {
  const result = cleanMailHtml('<script>alert(1)</script><form action="https://bad.invalid"><input></form><p onclick="alert(2)" style="background-image:url(https://bad.invalid)">Hello</p><img src="https://bad.invalid/pixel"><a href="javascript:alert(1)">X</a>', '1', [], false)
  assert.doesNotMatch(result.html, /<script|<form|<input|onclick|background-image|src=|javascript:/)
  assert.equal(result.blockedImages, 1)
})
test('rewrites known CID resources to authenticated local API only', () => {
  const result = cleanMailHtml('<img src="cid:logo" onerror="alert(1)"><img src="/api/mail/connect">', '42', [{ cid: 'logo', part: '2.1' }], false)
  assert.match(result.html, /\/api\/mail\/image\?id=42&amp;part=2.1/)
  assert.doesNotMatch(result.html, /onerror|\/api\/mail\/connect/)
})
test('restores Carbonio neutered images only with explicit permission', () => {
  assert.doesNotMatch(cleanMailHtml('<img dfsrc="https://example.com/a.png">','1',[],false).html, /src=/)
  assert.match(cleanMailHtml('<img dfsrc="https://example.com/a.png">','1',[],true).html, /src="https:/)
})
