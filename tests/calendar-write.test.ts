import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateCalendarWrite,calendarPayload,appointmentForEdit} from '../server/utils/calendar-write.ts'
const account='ana@ntl.com.br',start=Date.UTC(2026,9,20,12)
const base={confirmed:true,requestId:'12345678-1234-1234-1234-123456789012',calendarId:'10',title:'Planejamento',description:'Pauta',location:'Sala',url:'',start,end:start+3600000,allDay:false,minutes:10,attendees:'',repeat:'none',count:1}

test('calendar kinds persist and invitations have safe readable HTML and plain summaries',()=>{
  for(const kind of ['appointment','meeting','reminder','focus']){
    const input=validateCalendarWrite({...base,kind,title:'Teste <script>',description:'Texto & detalhes'},account)
    const payload=calendarPayload(input,account,'hub-test')
    assert.equal(input.kind,kind)
    assert.equal(payload.m.mp[0]?.ct,'multipart/alternative')
    assert.match(payload.m.mp[0]!.mp[0]!.content,/Início:/)
    assert.match(payload.m.mp[0]!.mp[1]!.content,/Teste &lt;script&gt;/)
    assert.doesNotMatch(payload.m.mp[0]!.mp[1]!.content,/<script>/)
    assert.equal(payload.m.inv.comp[0]?.fb,kind==='reminder'?'F':'B')
    assert.ok(payload.m.inv.comp[0]?.category)
  }
  assert.throws(()=>validateCalendarWrite({...base,kind:'invalid'},account))
  assert.throws(()=>validateCalendarWrite({...base,kind:'reminder',attendees:'bia@example.com',confirmInvites:true},account))
})
test('calendar validation bounds dates, reminders, recurrence and recipient confirmation',()=>{
  assert.equal(validateCalendarWrite(base,account).title,'Planejamento')
  for(const patch of [{confirmed:false},{end:start},{minutes:999},{repeat:'infinite'},{count:53},{title:'x\nBcc: evil@example.com'},{url:'javascript:alert(1)'},{url:'https://user:secret@example.com'},{attendees:'bia@example.com'},{calendarId:'other:10'}])assert.throws(()=>validateCalendarWrite({...base,...patch},account))
})
test('meeting invitations deduplicate attendees and exclude own account',()=>{
  const input=validateCalendarWrite({...base,attendees:'ANA@NTL.COM.BR, bia@example.com; BIA@example.com',confirmInvites:true},account)
  assert.deepEqual(input.attendees,['bia@example.com'])
  const payload=calendarPayload(input,account,'hub-test')
  assert.deepEqual(payload.m.e,[{t:'f',a:account},{t:'t',a:'bia@example.com'}])
  assert.equal((payload.m.inv.comp[0]?.at as any[])[0]?.rsvp,1)
})
test('personal event has no email recipients and preserves plain text description',()=>{
  const payload=calendarPayload(validateCalendarWrite({...base,url:'https://meet.example.com/room'},account),account,'hub-test')
  assert.equal(payload.m.e.length,1)
  assert.match(payload.m.mp[0]!.mp[0]!.content,/https:\/\/meet.example.com\/room/)
  assert.equal((payload.m.inv.comp[0]?.alarm as any[])[0]?.trigger.rel.m,10)
})
test('all day dates are exclusive at end and remain date-only in SOAP',()=>{
  const s=Date.UTC(2026,9,20,3),e=s+86400000
  const payload=calendarPayload(validateCalendarWrite({...base,start:s,end:e,allDay:true},account),account,'hub-test')
  assert.deepEqual(payload.m.inv.comp[0]?.s,{d:'20261020'})
  assert.deepEqual(payload.m.inv.comp[0]?.dur,{d:1})
  assert.equal(payload.m.inv.comp[0]?.e,undefined)
  assert.throws(()=>validateCalendarWrite({...base,allDay:true},account))
})
test('new recurrence is finite and uses an explicit occurrence count',()=>{
  const comp=calendarPayload(validateCalendarWrite({...base,repeat:'weekly',count:8},account),account,'hub-test').m.inv.comp[0]
  assert.deepEqual(comp?.recur,{add:[{rule:{freq:'WEE',interval:{ival:1},count:{num:8}}}]})
})
function original(extra:any={}){return {appt:{id:'100',l:'10',ms:1,rev:1,recur:'0',inv:{id:'101',comp:{uid:'hub-'+base.requestId+'@ntl-hub',name:'Planejamento',or:{a:account},s:{d:'20261020T120000Z'},e:{d:'20261020T130000Z'},...extra}}}}}
test('cancellation permits own non-recurring events and computes notification recipients',()=>{
  const item=appointmentForEdit(original({uid:'external-created',at:[{a:account},{a:'bia@example.com'}]}),account)
  assert.equal(item.canCancel,true)
  assert.deepEqual(item.cancelRecipients,['bia@example.com'])
  for(const patch of [{or:{a:'other@example.com'}},{recur:{add:[]}},{status:'CANC'},{at:[{a:'room@example.com',cutype:'RES'}]}])assert.equal(appointmentForEdit(original(patch),account).canCancel,false)
})
test('editing only accepts own simple Hub events and retains optimistic version',()=>{
  const item=appointmentForEdit(original(),account)
  assert.equal(item.editable,true);assert.equal(item.start,start);assert.equal(item.version.length,64)
  assert.equal(item.inviteId,'101')
  for(const patch of [{uid:'external-event'},{or:{a:'other@example.com'}},{recur:{add:[]}},{descHtml:{_content:'<p>Special content</p>'}}])assert.equal(appointmentForEdit(original(patch),account).editable,false)
  const data=original();Object.assign(data.appt.inv,{mp:{filename:'document.pdf',ct:'application/pdf'}})
  assert.equal(appointmentForEdit(data,account).editable,false)
})

test('whole-day events can reopen with their exclusive end when Carbonio returns the Hub duration format',()=>{
  const first=Date.UTC(2026,9,31,3)
  for(const days of [1,3,31]){
    const end=first+days*86400000
    const {m}=calendarPayload(validateCalendarWrite({...base,start:first,end,allDay:true},account),account,'hub-'+base.requestId+'@ntl-hub')
    const details=appointmentForEdit({appt:{id:'100',l:'10',ms:1,rev:1,inv:{id:'101',...m.inv}}},account)
    assert.equal(details.start,first);assert.equal(details.end,end);assert.equal(details.editable,true)
  }
})
test('only the plain day duration emitted by the Hub can substitute for an absent end',()=>{
  const start=Date.UTC(2026,9,20,3)
  const allDay={allDay:1,s:{d:'20261020'},e:undefined}
  assert.equal(appointmentForEdit(original({...allDay,dur:{d:'2'}}),account).end,start+2*86400000)
  for(const extra of [{dur:{d:0}},{dur:{d:-1}},{dur:{d:32}},{dur:{d:1.5}},{dur:{d:2,h:1}},{dur:{d:1,neg:1}},{dur:[{d:1},{d:1}]},{dur:{d:2},allDay:0},{dur:{d:2},e:{d:'invalid'}}]){
    const item=appointmentForEdit(original({...allDay,...extra}),account)
    assert.equal(item.end,null);assert.equal(item.editable,false)
  }
  assert.equal(appointmentForEdit(original({...allDay,dur:{d:2},e:{d:'20261021'}}),account).end,start+86400000)
})
