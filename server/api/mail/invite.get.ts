import {getQuery,createError} from 'h3'
import {session,soap} from '../../utils/carbonio'
import {list} from '../../utils/mail-model'
import {mailInviteReference} from '../../utils/mail-invite'
import {appointmentForEdit} from '../../utils/calendar-write'
import {calendarFolders} from '../../utils/hub-calendar'
export default defineEventHandler(async event=>{
  const user=session(event),{id}=getQuery(event)
  if(typeof id!=='string'||!/^\d+$/.test(id))throw createError({statusCode:400,statusMessage:'Mensagem inválida'})
  const response=await soap(event,'GetMsgRequest',{m:{id,read:0,html:0,max:10000}},user.token)
  const reference=mailInviteReference(list<any>(response.m)[0])
  if(!reference)return {invite:null}
  const details=appointmentForEdit(await soap(event,'GetAppointmentRequest',{id:reference.id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)
  const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
  if(details.uid!==reference.uid||!calendars.some(c=>c.id===details.calendarId))throw createError({statusCode:403,statusMessage:'Convite não corresponde à sua agenda'})
  return {invite:{id:details.id,title:details.title,start:details.start,end:details.end,allDay:details.allDay,version:details.version,organizer:details.organizer,participants:details.participants,canReply:details.canReply,replyRequested:details.replyRequested}}
})
