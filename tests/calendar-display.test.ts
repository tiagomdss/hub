import test from 'node:test'
import assert from 'node:assert/strict'
import {eventOnDay} from '../shared/calendar-display.ts'
test('all day exclusive end does not spill into the next date with offset differences',()=>{
  const start=Date.parse('2026-10-19T00:00:00-03:00')
  for(const duration of [86400000,86400001,90000000,97200000]){
    const event={start,end:start+duration,allDay:true,day:'2026-10-19'}
    assert.equal(eventOnDay(event,'2026-10-19'),true)
    assert.equal(eventOnDay(event,'2026-10-20'),false)
  }
  const multi={start,end:start+2*86400000,allDay:true,day:'2026-10-19'}
  assert.equal(eventOnDay(multi,'2026-10-20'),true)
  assert.equal(eventOnDay(multi,'2026-10-21'),false)
})
