import {calendarEmail} from './calendar-email.ts'
type ReplyEvent={title:string;start:number|null;end:number|null;allDay:boolean;organizer:string;location:string;meetingUrl:string}
export function calendarReplyMessage(event:ReplyEvent,account:string,verb:'ACCEPT'|'DECLINE'|'TENTATIVE'){
  const label={ACCEPT:'Presença confirmada',DECLINE:'Participação recusada',TENTATIVE:'Presença provisória'}[verb]
  const format=(value:number|null)=>value===null?'Não informado':new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',...(!event.allDay?{timeStyle:'short' as const}:{})}).format(value)
  const rows=[['Início',format(event.start)],['Fim',format(event.end===null?null:event.allDay?event.end-1:event.end)],['Horário','Brasília'],['Resposta de',account],['Organizador',event.organizer],...(event.location?[['Local',event.location]]:[])]
  const intro=account+' respondeu ao convite: '+label.toLowerCase()+'.'
  return {e:[{a:account,t:'f'},{a:event.organizer,t:'t'}],su:{_content:label+': '+event.title},mp:{ct:'multipart/alternative',mp:[{ct:'text/plain',content:intro+'\n\n'+event.title+'\n'+rows.map(row=>row.join(': ')).join('\n')+(event.meetingUrl?'\nLink: '+event.meetingUrl:'')},{ct:'text/html',content:calendarEmail('meeting',event.title,rows,event.meetingUrl,{eyebrow:label,intro,footer:'Resposta enviada ao organizador. Consulte o calendário para acompanhar os participantes.'})}]}}
}
