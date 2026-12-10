import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import {mailJson} from '../../utils/mail-json'
import {calendarFolders} from '../../utils/hub-calendar'
import {appointmentForEdit} from '../../utils/calendar-write'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,5000)
  if(body.confirmed!==true||typeof body.id!=='string'||!/^\d+$/.test(body.id)||typeof body.version!=='string'||!/^[a-f\d]{64}$/.test(body.version)||typeof body.requestId!=='string'||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(body.requestId))throw createError({statusCode:400,statusMessage:'Confirmação inválida'})
  const key='calendar-cancel:'+body.requestId,previous=user.writes.get(key)
  if(previous?.state==='done')return previous.result
  if(previous||writing.has(user))throw createError({statusCode:409,statusMessage:'Operação já iniciada. Confira o calendário antes de repetir.'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  writing.add(user);let started=false
  try{
    const current=appointmentForEdit(await soap(event,'GetAppointmentRequest',{id:body.id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)
    const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
    if(!current.canCancel||!calendars.some(c=>c.id===current.calendarId))throw createError({statusCode:403,statusMessage:'Somente o organizador pode cancelar um evento simples nesta etapa. Recorrências e recursos especiais ainda não são suportados.'})
    if(current.version!==body.version)throw createError({statusCode:409,statusMessage:'O compromisso mudou. Feche e abra novamente.'})
    if(current.cancelRecipients.length&&body.confirmInvites!==true)throw createError({statusCode:400,statusMessage:'Confirme o aviso aos participantes'})
    const content='Agendamento cancelado: '+current.title+'\n\nOrganizador: '+user.email+'\n'+current.description
    user.writes.set(key,{state:'pending'});started=true
    await soap(event,'CancelAppointmentRequest',{id:current.inviteId,comp:current.component,ms:current.ms,rev:current.rev,...(current.cancelRecipients.length?{m:{su:{_content:'Cancelado: '+current.title},e:[{t:'f',a:user.email},...current.cancelRecipients.map(a=>({t:'t',a}))],mp:[{ct:'text/plain',content}]}}:{})},user.token)
    const response={id:body.id,action:'calendar-cancel'};user.writes.set(key,{state:'done',result:response});return response
  }catch(e:any){if(started){user.writes.set(key,{state:'unknown'});throw createError({statusCode:502,statusMessage:'Cancelamento não confirmado. Confira o calendário antes de repetir.'})}if(e.statusCode)throw e;throw createError({statusCode:422,statusMessage:'Não foi possível validar o cancelamento'})}
  finally{writing.delete(user)}
})
