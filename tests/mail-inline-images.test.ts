import test from 'node:test'
import assert from 'node:assert/strict'
import {extractInlineImages} from '../server/utils/mail-inline-images.ts'
test('inline images become deduplicated CID references, never data URIs in outgoing HTML',()=>{
  const data=Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]).toString('base64')
  const result=extractInlineImages(`<p><img src="data:image/png;base64,${data}"><img src="data:image/png;base64,${data}"></p>`)
  assert.equal(result.images.length,1)
  assert.match(result.html,/cid:hub-/)
  assert.doesNotMatch(result.html,/data:image/)
})
test('inline image MIME must match its raster signature',()=>{
  assert.throws(()=>extractInlineImages('<img src="data:image/png;base64,PHN2Zz4=">'))
  assert.equal(extractInlineImages('<p>Sem imagens</p>').images.length,0)
})
