import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import {mailJson} from '../../utils/mail-json'
import {appointmentForEdit} from '../../utils/calendar-write'
import {calendarFolders} from '../../utils/hub-calendar'
import {validateInviteReply} from '../../utils/calendar-participation'
import {calendarReplyMessage} from '../../utils/calendar-reply-email'
import {calendarBrandParts} from '../../utils/calendar-brand'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event)
  let input:ReturnType<typeof validateInviteReply>
  try{input=validateInviteReply(await mailJson(event,5000))}catch{throw createError({statusCode:400,statusMessage:'Resposta ao convite inválida'})}
  const key='calendar-reply:'+input.requestId,previous=user.writes.get(key)
  if(previous?.state==='done')return previous.result
  if(previous||writing.has(user))throw createError({statusCode:409,statusMessage:'Resposta já iniciada. Atualize o evento antes de repetir.'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  writing.add(user);let started=false
  try{
    const current=appointmentForEdit(await soap(event,'GetAppointmentRequest',{id:input.id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)
    const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
    if(!current.canReply||!calendars.some(c=>c.id===current.calendarId)||!/^\d+$/.test(current.inviteId)||!Number.isSafeInteger(current.component))throw createError({statusCode:403,statusMessage:'Resposta disponível apenas para convites pessoais sem recorrência nesta etapa'})
    if(current.version!==input.version)throw createError({statusCode:409,statusMessage:'O convite mudou. Abra novamente antes de responder.'})
    const status={ACCEPT:'AC',DECLINE:'DE',TENTATIVE:'TE'}[input.verb]
    if(current.ownParticipation===status)return {id:input.id,action:'calendar-reply'}
    const m:Record<string,any>=calendarReplyMessage(current,user.email,input.verb)
    m.mp={ct:'multipart/related',mp:[m.mp,...await calendarBrandParts(event,user.token)]}
    user.writes.set(key,{state:'pending'});started=true
    await soap(event,'SendInviteReplyRequest',{id:current.inviteId,compNum:current.component,verb:input.verb,updateOrganizer:1,m},user.token)
    const response={id:input.id,action:'calendar-reply'};user.writes.set(key,{state:'done',result:response});return response
  }catch(e:any){if(started){user.writes.set(key,{state:'unknown'});throw createError({statusCode:502,statusMessage:'Resposta não confirmada. Atualize o convite antes de repetir.'})}if(e.statusCode)throw e;throw createError({statusCode:422,statusMessage:'Não foi possível validar este convite'})}
  finally{writing.delete(user)}
})
