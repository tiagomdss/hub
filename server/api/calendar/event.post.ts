import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import {mailJson} from '../../utils/mail-json'
import {calendarFolders,calendarInstances} from '../../utils/hub-calendar'
import {bookingOccurrences,bookingConflict} from '../../utils/calendar-conflicts'
import {calendarBrandParts} from '../../utils/calendar-brand'
import {validateCalendarWrite,calendarPayload,appointmentForEdit} from '../../utils/calendar-write'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event)
  let input:ReturnType<typeof validateCalendarWrite>
  try{input=validateCalendarWrite(await mailJson(event,100000),user.email)}catch(e:any){throw createError({statusCode:400,statusMessage:e.message||'Compromisso inválido'})}
  const key='calendar:'+input.requestId,previous=user.writes.get(key)
  if(previous?.state==='done')return previous.result
  if(previous||writing.has(user))throw createError({statusCode:409,statusMessage:'Operação já iniciada. Confira o Calendário antes de repetir.'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  writing.add(user);let started=false
  try{
    const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
    if(!calendars.some(c=>c.id===input.calendarId))throw createError({statusCode:403,statusMessage:'Calendário indisponível nesta conta'})
    let current:ReturnType<typeof appointmentForEdit>|undefined
    if(input.id){
      current=appointmentForEdit(await soap(event,'GetAppointmentRequest',{id:input.id,sync:1,includeContent:1,includeInvites:1},user.token),user.email)
      if(!current.editable||current.calendarId!==input.calendarId)throw createError({statusCode:403,statusMessage:current.reason||'Calendário não pode ser alterado nesta edição'})
      if(current.version!==input.version||!Number.isSafeInteger(current.ms)||!Number.isSafeInteger(current.rev)||!/^\d+$/.test(current.inviteId))throw createError({statusCode:409,statusMessage:'O evento mudou. Feche e abra novamente antes de editar.'})
      const original=current.attendees.split(', ').map(a=>a.toLowerCase()).filter(a=>a!==user.email.toLowerCase()).sort()
      if(JSON.stringify(original)!==JSON.stringify([...input.attendees].sort()))throw createError({statusCode:422,statusMessage:'Nesta etapa, os participantes de um evento existente devem ser mantidos para não deixar convites antigos sem cancelamento.'})
      if(input.repeat!=='none')throw createError({statusCode:422,statusMessage:'A edição de recorrências será disponibilizada em outra etapa'})
    }
    let occurrences:ReturnType<typeof bookingOccurrences>
    try{occurrences=bookingOccurrences(input)}catch(e){throw createError({statusCode:422,statusMessage:e instanceof Error?e.message:'Recorrência inválida'})}
    if(input.kind!=='reminder'){
      if(calendars.length>100)throw createError({statusCode:422,statusMessage:'Não foi possível verificar todos os calendários'})
      const first=occurrences[0]!.start,last=occurrences.at(-1)!.end
      for(let start=first;start<last;start+=63*86400000){
        const end=Math.min(last,start+63*86400000)
        for(let offset=0;offset<1000;offset+=200){
          const result=await soap(event,'SearchRequest',{types:'appointment',query:'('+calendars.map(c=>'inid:'+c.id).join(' OR ')+')',calExpandInstStart:start,calExpandInstEnd:end,limit:200,offset,sortBy:'none',read:0},user.token)
          const events=calendarInstances(result,start,end),conflict=bookingConflict(input,events)
          if(conflict){
            const item=conflict
            const when=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(item.start)
            throw createError({statusCode:422,data:{code:'CALENDAR_CONFLICT'},statusMessage:'Horário ocupado: '+item.title.slice(0,100)+' ('+when+'). Escolha outro horário.'})
          }
          const more=result.more===true||String(result.more)==='1'
          if(!more)break
          if(offset===800)throw createError({statusCode:422,statusMessage:'Agenda muito extensa para verificar conflitos. Nenhum convite foi enviado.'})
        }
      }
    }
    const payload=calendarPayload(input,user.email,current?.uid||'hub-'+input.requestId+'@ntl-hub')
    const brand=await calendarBrandParts(event,user.token)
    const message:Record<string,any>=payload.m
    message.mp=[{ct:'multipart/related',mp:[...message.mp,...brand]}]
    user.writes.set(key,{state:'pending'});started=true
    const result=await soap(event,current?'ModifyAppointmentRequest':'CreateAppointmentRequest',{...payload,...(current?{id:current.inviteId,comp:current.component,ms:current.ms,rev:current.rev}:{})},user.token)
    const id=String(result.calItemId||result.apptId||'')
    if(!/^\d+$/.test(id))throw new Error('Resultado sem identificador')
    const response={id,action:'calendar'};user.writes.set(key,{state:'done',result:response});return response
  }catch(e:any){if(started){user.writes.set(key,{state:'unknown'});throw createError({statusCode:502,statusMessage:'Resultado não confirmado. Confira o Calendário e os convites antes de repetir.'})}if(e.statusCode)throw e;throw createError({statusCode:422,statusMessage:'Não foi possível validar este compromisso'})}
  finally{writing.delete(user)}
})
