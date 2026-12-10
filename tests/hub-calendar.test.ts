import {test} from 'node:test'
import assert from 'node:assert/strict'
import {calendarFolders,calendarRange,calendarInstances} from '../server/utils/hub-calendar.ts'
test('calendar traversal only exposes numeric calendar folders, not mail or shared IDs',()=>{
  assert.deepEqual(calendarFolders({folder:{id:'1',folder:[{id:'2',view:'message'},{id:'10',view:'appointment',name:'Agenda'},{id:'shared:10',view:'appointment'}]}}),[{id:'10',name:'Agenda'}])
})
test('calendar range is bounded and rejects arrays and reversed dates',()=>{
  const s=Date.UTC(2026,9,1),e=s+42*86400000
  assert.deepEqual(calendarRange(String(s),String(e)),{start:s,end:e})
  for(const [a,b] of [[String(e),String(s)],[String(s),String(s+64*86400000)],[['123'],String(e)]])assert.throws(()=>calendarRange(a,b))
})
test('recurrence instances inherit appointment fields and keep exception overrides',()=>{
  const start=Date.UTC(2026,9,16,3)
  const events=calendarInstances({appt:{id:'100',l:'10',name:'Reunião',dur:3600000,recur:1,inst:[{s:start},{s:start+86400000,name:'Exceção'},{s:'invalid'}]}},start,start+3*86400000)
  assert.equal(events.length,2);assert.equal(events[0]?.recurring,true);assert.equal(events[1]?.title,'Exceção')
  assert.equal(calendarInstances({appt:{id:'101',inst:{s:start,allDay:1,tzo:-10800000,dur:86400000}}},start,start+86400000)[0]?.day,'2026-10-16')
})
