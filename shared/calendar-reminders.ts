export type ReminderEvent={key:string;title:string;location?:string;start:number;end:number;status:string;participation:string;allDay:boolean;alarmAt:number|null;hasAlarm:boolean}
export function reminderTrigger(event:ReminderEvent,fallbackMinutes:number){
  if(event.status==='CANC'||event.participation==='DE')return null
  if(event.hasAlarm)return event.alarmAt
  return event.allDay?null:event.start-fallbackMinutes*60000
}
export function reminderDue(event:ReminderEvent,now:number,fallbackMinutes:number){const at=reminderTrigger(event,fallbackMinutes);return at!==null&&Number.isFinite(at)&&now>=at&&now<=event.start+15*60000}
