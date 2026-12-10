import {getQuery,createError} from 'h3'
import {session,soap} from '../../utils/carbonio'
import {appointmentForEdit} from '../../utils/calendar-write'
export default defineEventHandler(async event=>{
  const user=session(event),{id}=getQuery(event)
  if(typeof id!=='string'||!/^\d+$/.test(id))throw createError({statusCode:400,statusMessage:'Evento inválido'})
  try{return appointmentForEdit(await soap(event,'GetAppointmentRequest',{id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)}catch(e:any){if(e.statusCode)throw e;throw createError({statusCode:422,statusMessage:'Detalhes do evento indisponíveis'})}
})
