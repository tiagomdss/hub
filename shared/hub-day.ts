export type DaySummaryEvent={preview?:string;key:string;title:string;location:string;start:number;end:number;allDay:boolean;status:string;participation:string;calendarId:string}
export type DaySummaryData={events:DaySummaryEvent[];truncated:boolean}
export function hasDayCommitments(data:DaySummaryData){return data.events.some(event=>event.status!=='CANC'&&event.participation!=='DE')}
export function hubDayRange(now:number){
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
  const start=Date.parse(day+'T00:00:00-03:00')
  return {day,start,end:start+86400000}
}
