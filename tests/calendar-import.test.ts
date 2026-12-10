import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareCalendarImport} from '../server/utils/calendar-import.ts'

const file = [
  'BEGIN:VCALENDAR','VERSION:2.0','METHOD:REQUEST','BEGIN:VEVENT','UID:original',
  'DTSTART;TZID=America/Sao_Paulo:20261106T090000','RRULE:FREQ=WEEKLY;COUNT=4',
  'ATTENDEE;CN=Guest:mailto:guest@example.test','ORGANIZER:mailto:owner@example.test',
  'BEGIN:VALARM','ACTION:EMAIL','END:VALARM','END:VEVENT','BEGIN:VEVENT','UID:original',
  'RECURRENCE-ID;TZID=America/Sao_Paulo:20261113T090000','DTSTART;TZID=America/Sao_Paulo:20261113T100000',
  'END:VEVENT','END:VCALENDAR'
].join('\r\n')

test('imports personal copies without invite or alarm data and keeps recurring exceptions linked',()=>{
  const a = prepareCalendarImport(file,'first'), b = prepareCalendarImport(file,'second')
  assert.deepEqual(a.summary,{events:2,series:1,recurring:1,guests:1,alarms:1})
  assert.equal(a.digest,b.digest)
  assert.notEqual(a.ics,b.ics)
  assert.doesNotMatch(a.ics,/ATTENDEE|ORGANIZER|VALARM|METHOD|UID:original/)
  assert.match(a.ics,/RRULE:FREQ=WEEKLY;COUNT=4/)
  assert.match(a.ics,/RECURRENCE-ID;TZID=America\/Sao_Paulo/)
  const uids = [...a.ics.matchAll(/^UID:(.+)$/gm)].map(match=>match[1])
  assert.equal(uids.length,2)
  assert.equal(uids[0],uids[1])
})

test('rejects incomplete or unsupported calendars',()=>{
  assert.throws(()=>prepareCalendarImport(file.replace('END:VCALENDAR','')))
  assert.throws(()=>prepareCalendarImport(file.replaceAll('VEVENT','VTODO')))
})
