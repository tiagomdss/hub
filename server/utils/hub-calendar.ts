import {calendarKind} from '../../shared/calendar-kind.ts'
const array=(value:any):any[]=>value==null?[]:Array.isArray(value)?value:[value]
const flag=(value:any)=>value===true||value===1||value==='1'
export function calendarFolders(root:any):{id:string;name:string;color?:string}[]{
  return array(root?.folder).flatMap(folder=>[
    ...(folder.view==='appointment'&&/^\d+$/.test(String(folder.id))?[{id:String(folder.id),name:String(folder.name||'Calendário').slice(0,200),...(/^#[a-f\d]{6}$/i.test(folder.rgb)?{color:folder.rgb.toLowerCase()}:{})}]:[]),
    ...calendarFolders(folder),
  ])
}
export function calendarRange(start:unknown,end:unknown){
  if(typeof start!=='string'||typeof end!=='string'||!/^\d{13}$/.test(start)||!/^\d{13}$/.test(end))throw new Error('Período inválido')
  const s=Number(start),e=Number(end)
  if(s<Date.UTC(2020,0,1)||e<=s||e-s>63*86400000||e>Date.UTC(2101,0,1))throw new Error('Consulte até 63 dias entre 2020 e 2100')
  return {start:s,end:e}
}
export function calendarInstances(response:any,start:number,end:number){
  return array(response?.appt).flatMap(appt=>array(appt.inst).flatMap(instance=>{
    const s=Number(instance.s),duration=Number(instance.dur??appt.dur??0),id=String(appt.id)
    if(!/^\d+$/.test(id)||!Number.isSafeInteger(s)||!Number.isSafeInteger(duration)||duration<0||s>=end||s+Math.max(duration,1)<=start)return []
    const info={...appt,...instance},allDay=flag(info.allDay),tzo=Number(info.tzo)
    const alarm=array(appt.alarmData).find(item=>Number(item.alarmInstStart)===s)
    const rawAlarm=instance.nextAlarm??alarm?.nextAlarm
    const alarmAt=rawAlarm!==undefined&&Number.isSafeInteger(Number(rawAlarm))&&Number(rawAlarm)>0?Number(rawAlarm):null
    return [{kind:calendarKind(info.category,String(info.name||'')),key:id+':'+s,id,calendarId:String(appt.l),title:String(info.name||'(Sem título)').slice(0,500),location:String(info.loc||'').slice(0,500),start:s,end:s+duration,allDay,day:allDay&&Number.isFinite(tzo)?new Date(s+tzo).toISOString().slice(0,10):null,recurring:flag(info.recur),freeBusy:String(info.fba||info.fb||''),transparent:info.transp==='T',status:String(info.status||''),participation:String(info.ptst||''),alarmAt,hasAlarm:flag(info.alarm)||!!alarm||alarmAt!==null,preview:String(instance.fr?._content??instance.fr??appt.fr?._content??appt.fr??'').slice(0,1000)}]
  })).sort((a,b)=>a.start-b.start)
}
