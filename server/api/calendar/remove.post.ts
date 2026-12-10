import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {mailJson} from '../../utils/mail-json'
import {calendarFolders} from '../../utils/hub-calendar'
import {appointmentForEdit} from '../../utils/calendar-write'
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,5000)
  if(body.confirmed!==true||typeof body.id!=='string'||!/^\d+$/.test(body.id)||typeof body.version!=='string'||!/^[a-f\d]{64}$/.test(body.version))throw createError({statusCode:400,statusMessage:'Confirmação inválida'})
  const current=appointmentForEdit(await soap(event,'GetAppointmentRequest',{id:body.id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)
  const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
  if(!current.canRemove||!calendars.some(c=>c.id===current.calendarId))throw createError({statusCode:403,statusMessage:'Remoção disponível apenas para eventos sem recorrência em sua agenda pessoal'})
  if(current.version!==body.version)throw createError({statusCode:409,statusMessage:'O evento mudou. Abra os detalhes novamente.'})
  await soap(event,'ItemActionRequest',{action:{id:body.id,op:'trash'}},user.token)
  const result=await soap(event,'GetAppointmentRequest',{id:body.id,sync:1,includeContent:1,includeInvites:1},user.token)
  const after=appointmentForEdit(result,user.email)
  if(after.calendarId!=='3')throw createError({statusCode:502,statusMessage:'Remoção não confirmada. Atualize a agenda antes de repetir.'})
  return {id:body.id,action:'calendar-remove'}
})
