import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareCalendarImport,maxCalendarImportBodyBytes} from '../server/utils/calendar-import.ts'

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

test('accepts ICS through 10 MB inclusive and rejects one extra UTF-8 byte',()=>{
  const source = file.replace('END:VEVENT','SUMMARY:Reunião\r\nATTACH;ENCODING=BASE64;VALUE=BINARY:\r\nEND:VEVENT')
  const exact = source.replace('BINARY:', 'BINARY:' + 'A'.repeat(10_000_000 - Buffer.byteLength(source)))
  assert.equal(Buffer.byteLength(exact),10_000_000)
  const result = prepareCalendarImport(exact)
  assert.equal(result.summary.events,2)
  assert.match(result.ics,/SUMMARY:Reunião/)
  assert.doesNotMatch(result.ics,/ATTACH/)
  assert.throws(()=>prepareCalendarImport(exact+' '),/10 MB/)
})

test('allows JSON transport overhead without raising the ICS or event limits',()=>{
  const escaped = file.replace('END:VEVENT','DESCRIPTION:'+'\\'.repeat(9_999_000)+'\r\nEND:VEVENT')
  const body = JSON.stringify({action:'import',confirmed:true,digest:'a'.repeat(64),name:'Férias',ics:escaped})
  assert.ok(Buffer.byteLength(body) <= maxCalendarImportBodyBytes)
  assert.equal(prepareCalendarImport(escaped).summary.events,2)
  const events = 'BEGIN:VEVENT\r\nUID:sample\r\nEND:VEVENT\r\n'.repeat(2001)
  assert.throws(()=>prepareCalendarImport('BEGIN:VCALENDAR\r\n'+events+'END:VCALENDAR'),/2\.000/)
})
