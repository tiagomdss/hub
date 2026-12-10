export function eventOnDay(event:{start:number;end:number;allDay:boolean;day:string|null},day:string){
  const start=Date.parse(day+'T00:00:00-03:00'),end=start+86400000
  if(event.allDay&&event.day){
    // All-day dates use an exclusive end; timezone offsets must not add a day.
    const days=Math.max(1,Math.round((event.end-event.start)/86400000))
    const exclusiveEnd=new Date(Date.parse(event.day+'T12:00:00Z')+days*86400000).toISOString().slice(0,10)
    return event.day<=day&&day<exclusiveEnd
  }
  return event.start<end&&Math.max(event.end,event.start+1)>start
}
