import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hubDayRange} from '../shared/hub-day.ts'
test('daily agenda respects Brasilia date across the UTC midnight boundary',()=>{
  const result=hubDayRange(Date.UTC(2026,9,17,1))
  assert.equal(result.day,'2026-10-16');assert.equal(result.start,Date.UTC(2026,9,16,3));assert.equal(result.end-result.start,86400000)
})
