import {createHash} from 'node:crypto'
import {calendarMeetingLink,calendarDescription} from './calendar-link.ts'
import {participationDetails} from './calendar-participation.ts'
import {calendarEmail} from './calendar-email.ts'
import {recipients} from './mail-compose.ts'
import {list} from './mail-model.ts'
import {calendarKinds,type CalendarKind} from '../../shared/calendar-kind.ts'
export type CalendarWrite={requestId:string;calendarId:string;title:string;description:string;location:string;url:string;start:number;end:number;allDay:boolean;minutes:number|null;attendees:string[];repeat:'none'|'daily'|'weekly';count:number;kind?:CalendarKind;id?:string;version?:string}
export function validateCalendarWrite(value:any,account:string):CalendarWrite{
  if(!value||value.confirmed!==true)throw new Error('Confirme a gravação do compromisso')
  const text=(key:string,max:number)=>{if(typeof value[key]!=='string'||value[key].length>max||value[key].includes('\0'))throw new Error('Campo inválido: '+key);return value[key].trim()}
  const title=text('title',300),description=text('description',20000),location=text('location',500),url=text('url',2000)
  if(!title||/[\r\n]/.test(title+location))throw new Error('Informe um título válido')
  if(url){let parsed:URL;try{parsed=new URL(url)}catch{throw new Error('Link de reunião inválido')}if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw new Error('Use um link HTTPS de reunião, sem credenciais')}
  if(typeof value.requestId!=='string'||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value.requestId))throw new Error('Identificador inválido')
  if(typeof value.calendarId!=='string'||!/^\d+$/.test(value.calendarId))throw new Error('Escolha um calendário válido')
  const start=value.start,end=value.end
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<Date.UTC(2020,0,1)||end>Date.UTC(2101,0,1)||end<=start||end-start>31*86400000)throw new Error('Informe início e fim válidos, com até 31 dias de duração')
  if(typeof value.allDay!=='boolean')throw new Error('Tipo de data inválido')
  if(value.allDay&&((start-10800000)%86400000!==0||(end-start)%86400000!==0))throw new Error('Eventos de dia inteiro devem usar datas completas de Brasília')
  if(value.minutes!==null&&![0,5,10,15,30,60,1440].includes(value.minutes))throw new Error('Antecedência inválida')
  const attendees=recipients(value.attendees).filter(email=>email!==account.toLowerCase())
  if(attendees.length>50)throw new Error('Use até 50 participantes')
  if(attendees.length&&value.confirmInvites!==true)throw new Error('Confirme o envio dos convites por e-mail')
  if(!['none','daily','weekly'].includes(value.repeat)||!Number.isInteger(value.count)||value.count<1||value.count>52)throw new Error('Repetição inválida; use até 52 ocorrências')
  if(value.id!==undefined&&(typeof value.id!=='string'||!/^\d+$/.test(value.id)||typeof value.version!=='string'||!/^[a-f\d]{64}$/.test(value.version)))throw new Error('Versão do evento inválida')
  const kind=value.kind??'appointment'
  if(!Object.hasOwn(calendarKinds,kind))throw new Error('Tipo de compromisso inválido')
  if(kind==='reminder'&&attendees.length)throw new Error('Lembretes são pessoais; escolha compromisso ou reunião para convidar pessoas')
  return {requestId:value.requestId,calendarId:value.calendarId,title,description,location,url,start,end,allDay:value.allDay,minutes:value.minutes,attendees,repeat:value.repeat,count:value.count,id:value.id,version:value.version,kind}
}
const content=(value:any)=>typeof value==='string'?value:String(value?._content||'')
function parseDate(raw:any,allDay:boolean){const value=list<any>(raw)[0],d=String(value?.d||'');if(value?.u!==undefined&&Number.isSafeInteger(Number(value.u)))return Number(value.u);if(allDay&&/^\d{8}(T\d{6}Z?)?$/.test(d))return Date.parse(d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6,8)+'T00:00:00-03:00');if(/^\d{8}T\d{6}Z$/.test(d))return Date.parse(d.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'));return NaN}
function appointmentEnd(comp:any,allDay:boolean,start:number){
  if(comp.e!=null)return parseDate(comp.e,allDay)
  // The Hub writes a date-only start plus a positive whole-day duration, not an explicit end.
  if(!allDay||!Number.isFinite(start))return NaN
  const durations=list<any>(comp.dur),duration=durations[0]
  if(durations.length!==1||!duration||Object.keys(duration).some(key=>key!=='d'))return NaN
  const dayCount=duration.d
  if((typeof dayCount!=='number'&&typeof dayCount!=='string')||!/^[1-9]\d?$/.test(String(dayCount))||Number(dayCount)>31)return NaN
  return start+Number(dayCount)*86400000
}
export function appointmentForEdit(response:any,account:string){
  const appt=list<any>(response.appt)[0],inv=list<any>(appt?.inv)[0],comp=list<any>(inv?.comp)[0]
  if(!appt||!inv||!comp)throw new Error('Detalhes do compromisso indisponíveis')
  const owner=String(comp.or?.a||'').toLowerCase()===account.toLowerCase(),uid=String(comp.uid||appt.uid||''),allDay=comp.allDay===true||String(comp.allDay)==='1'
  const start=parseDate(comp.s,allDay),end=appointmentEnd(comp,allDay,start),version=createHash('sha256').update(JSON.stringify(appt)).digest('hex')
  const brandPart=(node:any)=>node?.ct==='image/png'&&node.cd!=='attachment'&&['hub-brand@ntl-hub','ntl-brand@ntl-hub'].includes(String(node.ci||'').replace(/^<|>$/g,''))&&['hub.png','ntl.png'].includes(String(node.filename||''))
  const unsafeParts=(node:any):boolean=>!!node&&((!!node.filename&&!brandPart(node))||node.cd==='attachment'||list<any>(node.mp).some(unsafeParts))
  const editable=owner&&/^hub-[a-f\d-]{36}@ntl-hub$/.test(uid)&&!comp.recur&&!['1', 'true'].includes(String(appt.recur))&&!list<any>(comp.at).some(a=>a.cutype==='RES')&&list(appt.inv).length===1&&!unsafeParts(inv)&&!unsafeParts(appt)&&!content(comp.descHtml)&&Number.isFinite(start)&&Number.isFinite(end)
  const canCancel=owner&&!comp.recur&&!['1','true'].includes(String(appt.recur))&&list(appt.inv).length===1&&!list<any>(comp.at).some(a=>a.cutype==='RES')&&comp.status!=='CANC'&&/^\d+$/.test(String(inv.id))&&Number.isSafeInteger(Number(appt.ms))&&Number.isSafeInteger(Number(appt.rev))
  const cancelRecipients=recipients(list<any>(comp.at).map(a=>String(a.a||'')).filter(Boolean).join(',')).filter(a=>a!==account.toLowerCase())
  const alarm=list<any>(comp.alarm)[0]?.trigger?.rel
  const minutes=alarm&&String(alarm.neg)==='1'&&(!alarm.related||alarm.related==='START')&&!alarm.d&&!alarm.h&&!alarm.w?Number(alarm.m||0):null
  return {...participationDetails({...comp,recur:comp.recur||(['1','true'].includes(String(appt.recur))?{}:undefined),ex:comp.ex||list(appt.inv).length!==1},account),canRemove:!comp.recur&&!['1','true'].includes(String(appt.recur))&&list(appt.inv).length===1,canCancel,cancelRecipients,kind:(Object.keys(calendarKinds) as CalendarKind[]).find(key=>list<any>(comp.category).some(category=>content(category)==='Hub NTL: '+calendarKinds[key]))??'appointment',id:String(appt.id),calendarId:String(appt.l),title:String(comp.name||''),description:calendarDescription(comp),meetingUrl:calendarMeetingLink(comp),location:String(comp.loc||''),url:String(comp.url||''),start:Number.isFinite(start)?start:null,end:Number.isFinite(end)?end:null,allDay,attendees:list<any>(comp.at).map(a=>String(a.a||'')).filter(Boolean).join(', '),minutes:minutes!==null&&[0,5,10,15,30,60,1440].includes(minutes)?minutes:null,repeat:'none',count:1,version,editable,reason:editable?'':'A edição está disponível para eventos simples criados pelo Hub, sem recorrência, anexos ou recursos especiais.',inviteId:String(inv.id||''),component:Number(comp.compNum??inv.compNum??0),ms:Number(appt.ms),rev:Number(appt.rev),uid}
}
export function calendarPayload(input:CalendarWrite,account:string,uid:string){
  const stamp=(ms:number)=>input.allDay?new Date(ms-10800000).toISOString().slice(0,10).replace(/-/g,''):new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')
  const kind=input.kind??'appointment',label=calendarKinds[kind]
  const format=(ms:number)=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',...(!input.allDay?{timeStyle:'short' as const}:{})}).format(ms)
  const rows=[['Tipo',label],['Título',input.title],['Início',format(input.start)],['Fim',format(input.allDay?input.end-86400000:input.end)],['Horário',input.allDay?'Dia inteiro':'Brasília'],['Local',input.location],['Link',input.url],['Organizador',account],['Participantes',input.attendees.join(', ')],['Repetição',input.repeat==='none'?'Não repete':`${input.repeat==='daily'?'Diária':'Semanal'} · ${input.count} ocorrências`],['Descrição',input.description]].filter(([,value])=>value)
  const description=rows.map(([key,value])=>key+': '+value).join('\n\n')
  const html=calendarEmail(kind,input.title,rows,input.url)
  const component:Record<string,unknown>={name:input.title,loc:input.location,allDay:input.allDay?1:0,status:'CONF',class:'PUB',fb:'B',transp:'O',uid,isOrg:1,rsvp:1,s:{d:stamp(input.start)},...(input.allDay?{dur:{d:(input.end-input.start)/86400000}}:{e:{d:stamp(input.end)}}),or:{a:account},desc:{_content:input.description},...(input.url?{url:input.url}:{}),at:input.attendees.map(a=>({a,role:'REQ',ptst:'NE',rsvp:1})),...(input.minutes!==null?{alarm:[{action:'DISPLAY',trigger:{rel:{neg:1,m:input.minutes,related:'START'}},desc:{_content:input.title}}]}:{})}
  if(input.repeat!=='none')component.recur={add:[{rule:{freq:input.repeat==='daily'?'DAI':'WEE',interval:{ival:1},count:{num:input.count}}}]}
  component.category=[{_content:'Hub NTL: '+label}]
  if(kind==='reminder'){component.fb='F';component.transp='T'}
  return {m:{l:input.calendarId,su:{_content:label+': '+input.title},e:[{t:'f',a:account},...input.attendees.map(a=>({t:'t',a}))],inv:{comp:[component]},mp:[{ct:'multipart/alternative',mp:[{ct:'text/plain',content:description},{ct:'text/html',content:html}]}]}}
}
