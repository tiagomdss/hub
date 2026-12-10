import type {CalendarWrite} from './calendar-write.ts'
export function bookingOccurrences(input:Pick<CalendarWrite,'start'|'end'|'repeat'|'count'>){
  const step=(input.repeat==='weekly'?7:1)*86400000
  if(input.repeat!=='none'&&input.count>1&&input.end-input.start>step)throw new Error('As ocorrências se sobrepõem. Reduza a duração ou altere a repetição.')
  const result=Array.from({length:input.repeat==='none'?1:input.count},(_,index)=>({start:input.start+index*step,end:input.end+index*step}))
  if(result.some(item=>item.end>Date.UTC(2101,0,1)))throw new Error('A recorrência ultrapassa o período permitido')
  return result
}
type BusyEvent={id:string;start:number;end:number;status:string;participation:string;freeBusy?:string;transparent?:boolean;kind?:string}
export function bookingConflict<T extends BusyEvent>(input:Pick<CalendarWrite,'start'|'end'|'repeat'|'count'|'id'|'kind'>,events:T[]){
  if(input.kind==='reminder')return undefined
  const occurrences=bookingOccurrences(input)
  return events.find(event=>event.id!==input.id&&event.status!=='CANC'&&event.participation!=='DE'&&event.freeBusy!=='F'&&!event.transparent&&event.kind!=='reminder'&&occurrences.some(item=>item.start<event.end&&item.end>event.start))
}
