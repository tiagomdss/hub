import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reminderDue,reminderTrigger,type ReminderEvent} from '../shared/calendar-reminders.ts'
import {calendarInstances} from '../server/utils/hub-calendar.ts'
import {hubProfile} from '../server/utils/hub-profile.ts'
const start=Date.UTC(2026,9,16,15)
const event:ReminderEvent={key:'1',title:'Teste',start,end:start+3600000,status:'CONF',participation:'AC',allDay:false,alarmAt:null,hasAlarm:false}
test('reminders use configured alarm before browser fallback',()=>{
  assert.equal(reminderTrigger(event,10),start-600000)
  assert.equal(reminderTrigger({...event,hasAlarm:true,alarmAt:start-1800000},10),start-1800000)
  assert.equal(reminderTrigger({...event,hasAlarm:true},10),null)
  assert.equal(reminderDue(event,start-600001,10),false)
  assert.equal(reminderDue(event,start-600000,10),true)
  assert.equal(reminderDue(event,start+16*60000,10),false)
})
test('cancelled, declined and all-day events without alarms do not trigger',()=>{
  for(const patch of [{status:'CANC'},{participation:'DE'},{allDay:true}])assert.equal(reminderTrigger({...event,...patch},10),null)
})
test('alarm instances are not assigned to another recurrence occurrence',()=>{
  const result=calendarInstances({appt:{id:'1',l:'10',alarm:1,inst:[{s:start},{s:start+86400000}],alarmData:{alarmInstStart:start,nextAlarm:start-600000}}},start-1,start+2*86400000)
  assert.equal(result[0]?.alarmAt,start-600000);assert.equal(result[1]?.alarmAt,null)
})
test('profile uses authenticated account attributes and accepts only raster photos',()=>{
  assert.equal(hubProfile({attrs:{_attrs:{displayName:'Ana Silva',jpegPhoto:Buffer.from('<svg/>').toString('base64')}}},'ana@example.com').photo,null)
  assert.equal(hubProfile({attrs:{_attrs:{displayName:'Ana Silva'}}},'ana@example.com').name,'Ana Silva')
  assert.equal(hubProfile({},'ana.silva@example.com').photoSource,'initials')
})
