import {test} from 'node:test'
import assert from 'node:assert/strict'
import {bookingConflict,bookingOccurrences} from '../server/utils/calendar-conflicts.ts'
import {calendarReplyMessage} from '../server/utils/calendar-reply-email.ts'
const input={start:1000,end:2000,repeat:'none' as const,count:1,kind:'meeting' as const}
const busy={id:'1',start:1500,end:2500,status:'CONF',participation:'AC'}
test('blocks overlaps, allows adjacent periods and ignores edited event',()=>{
  assert.equal(bookingConflict(input,[busy]),busy)
  assert.equal(bookingConflict(input,[{...busy,start:2000}]),undefined)
  assert.equal(bookingConflict({...input,id:'1'},[busy]),undefined)
})
test('free, cancelled, declined and reminders do not block',()=>{
  for(const change of [{freeBusy:'F'},{transparent:true},{status:'CANC'},{participation:'DE'},{kind:'reminder'}])assert.equal(bookingConflict(input,[{...busy,...change}]),undefined)
  assert.equal(bookingConflict({...input,kind:'reminder'},[busy]),undefined)
})
test('checks subsequent recurring instances and date limit',()=>{
  assert.equal(bookingConflict({...input,repeat:'weekly',count:2},[{...busy,start:1500+7*86400000,end:2500+7*86400000}])?.id,'1')
  assert.throws(()=>bookingOccurrences({...input,start:Date.UTC(2100,11,31),end:Date.UTC(2101,0,1),repeat:'weekly',count:2}))
})
test('reply contains styled status, escaped title, link and plain alternative',()=>{
  for(const verb of ['ACCEPT','DECLINE','TENTATIVE'] as const){
    const reply=calendarReplyMessage({title:'<Reunião>',start:1792497600000,end:1792501200000,allDay:false,organizer:'org@example.com',location:'Virtual',meetingUrl:'https://example.com/meet'},'guest@example.com',verb)
    assert.match(reply.mp.mp[1]!.content,/&lt;Reunião&gt;/)
    assert.match(reply.mp.mp[1]!.content,/https:\/\/example.com\/meet/)
    assert.doesNotMatch(reply.mp.mp[1]!.content,/Você foi convidado|Convite original|Aceite, recuse/)
    assert.equal(reply.e[1]!.a,'org@example.com')
  }
})
