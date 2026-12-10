import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readableMailColor,contrastRatio} from '../shared/mail-contrast.ts'
test('dark footer gets readable light text; light cards keep dark text',()=>{
  assert.equal(readableMailColor([32,51,74],[70,69,68]),'#ffffff')
  assert.equal(readableMailColor([32,51,74],[255,255,255]),null)
  assert.equal(readableMailColor([255,255,255],[237,243,255]),'#20334a')
})
test('preserves readable brand colors and calendar button text',()=>{
  assert.equal(readableMailColor([255,255,255],[21,86,207]),null)
  assert.equal(readableMailColor([21,86,207],[255,255,255]),null)
  assert.ok(contrastRatio([255,255,255],[70,69,68])>=4.5)
})
