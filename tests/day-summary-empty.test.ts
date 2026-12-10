import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hasDayCommitments,type DaySummaryEvent} from '../shared/hub-day.ts'
const event:DaySummaryEvent={key:'1',title:'Reunião',location:'',start:1,end:2,allDay:false,status:'CONF',participation:'AC',calendarId:'10'}
test('empty, cancelled and declined agendas do not trigger automatic summary',()=>{
  assert.equal(hasDayCommitments({events:[],truncated:false}),false)
  assert.equal(hasDayCommitments({events:[{...event,status:'CANC'},{...event,participation:'DE'}],truncated:false}),false)
  assert.equal(hasDayCommitments({events:[event],truncated:false}),true)
  assert.equal(hasDayCommitments({events:[{...event,allDay:true}],truncated:false}),true)
})
