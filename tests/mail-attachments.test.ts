import { test } from 'node:test'
import assert from 'node:assert/strict'
import { attachments, messageDetails } from '../server/utils/mail-model.ts'
import { attachmentDisposition, safeImage } from '../server/utils/mail-attachments.ts'
test('extracts sender, recipients, CC and message details', () => {
  const result = messageDetails({ s: 123, mid: '<test@example.com>', e: [{t:'f',a:'a@example.com',p:'Ana'}, {t:'t',a:'b@example.com'}, {t:'c',a:'c@example.com'}] })
  assert.equal(result.from[0]?.name, 'Ana'); assert.equal(result.to[0]?.address, 'b@example.com'); assert.equal(result.cc.length, 1); assert.equal(result.size, 123)
})
test('extracts nested attachments, not message bodies', () => {
  const result = attachments({ mp: [{ct:'text/plain',part:'1',content:'body'}, {ct:'application/pdf',part:'2',filename:'contrato.pdf',s:100,cd:'attachment'}, {ct:'image/png',part:'3.1',filename:'logo.png',s:20,cd:'inline'}] })
  assert.equal(result.length, 2); assert.equal(result[0]?.name, 'contrato.pdf'); assert.equal(result[1]?.inline, true)
})
test('filenames cannot inject response headers or paths', () => {
  const disposition = attachmentDisposition('../a\r\nX-Bad:yes".pdf')
  assert.doesNotMatch(disposition, /[\r\n]/); assert.match(disposition, /^attachment;/); assert.match(disposition, /filename\*=UTF-8''/)
})
test('preview accepts raster signatures, never HTML or SVG disguised as images', () => {
  assert.equal(safeImage('image/png', Buffer.from('<svg onload="alert(1)">')), false)
  assert.equal(safeImage('image/png', Buffer.from([137,80,78,71,13,10,26,10])), true)
  assert.equal(safeImage('image/svg+xml', Buffer.from('<svg/>')), false)
})
