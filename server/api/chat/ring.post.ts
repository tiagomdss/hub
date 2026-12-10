import type {RowDataPacket} from 'mysql2/promise'
import {checkOrigin} from '../../utils/carbonio'
import {chatIdentity,requireChatMember} from '../../utils/chat-store'
import {hubDatabase} from '../../utils/hub-database'
import {mailJson} from '../../utils/mail-json'
import {chatUuid} from '../../../shared/chat'
import {chatCallSignals} from '../../utils/chat-call-signals'
import {notifyChat,chatWriteAllowed} from '../../utils/chat-events'
import {recordCallStart,recordCallResponse} from '../../utils/chat-call-history'
import {requireHubModule} from '../../utils/hub-modules'
export default defineEventHandler(async event=>{
  requireHubModule(event,'calls')
  checkOrigin(event)
  const {actor}=await chatIdentity(event),body=await mailJson(event,1000)
  if(!chatWriteAllowed('call-signal:'+actor.directoryId))throw createError({statusCode:429})
  if(!chatUuid(body?.room))throw createError({statusCode:400})
  await requireChatMember(event,body.room,actor.directoryId)
  let call,room=body.room
  if(body.action==='start'){
    if(typeof body.video!=='boolean')throw createError({statusCode:400})
    const db=hubDatabase(event)
    const [members]=await db.execute<RowDataPacket[]>('SELECT user_id,display_name FROM hub_chat_members WHERE room_id=?',[room])
    const [rooms]=await db.execute<RowDataPacket[]>('SELECT kind,title FROM hub_chat_rooms WHERE id=?',[room])
    const title=rooms[0]?.kind==='direct'?'Conversa individual':String(rooms[0]?.title||'Chamada do grupo')
    try{call=chatCallSignals.start(room,title,actor.directoryId,actor.name,body.video,members.map(m=>m.user_id))}catch{throw createError({statusCode:409,statusMessage:'Um dos participantes já está em outra chamada. Tente novamente em instantes.'})}
    try{await recordCallStart(event,call,members.map(m=>({id:m.user_id,name:m.display_name})))}catch(error){chatCallSignals.change(call.id,actor.directoryId,'end');throw error}
  }else{
    if(!chatUuid(body.id)||!['accept','decline','end'].includes(body.action))throw createError({statusCode:400})
    const own=chatCallSignals.list(actor.directoryId).find(c=>c.id===body.id&&c.room===room)
    if(!own)throw createError({statusCode:404,statusMessage:'Esta chamada já foi encerrada.'})
    try{room=chatCallSignals.change(body.id,actor.directoryId,body.action)}catch{throw createError({statusCode:404,statusMessage:'Esta chamada já foi encerrada.'})}
    await recordCallResponse(event,body.id,actor.directoryId,body.action,!chatCallSignals.has(body.id))
    call=chatCallSignals.list(actor.directoryId).find(c=>c.id===body.id)
  }
  await notifyChat(event,room)
  return {call:call||null}
})
