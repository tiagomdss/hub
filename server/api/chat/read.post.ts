import type {RowDataPacket} from 'mysql2/promise'
import {checkOrigin} from '../../utils/carbonio'
import {chatIdentity,requireChatMember} from '../../utils/chat-store'
import {hubDatabase} from '../../utils/hub-database'
import {mailJson} from '../../utils/mail-json'
import {chatUuid} from '../../../shared/chat'
import {notifyChat,chatWriteAllowed} from '../../utils/chat-events'
import {CHAT_READ_ADVANCES_SQL,CHAT_MARK_READ_SQL} from '../../utils/chat-unread-sql'
export default defineEventHandler(async event=>{
  checkOrigin(event)
  const {actor}=await chatIdentity(event),body=await mailJson(event,1000)
  if(!chatUuid(body?.room)||!chatUuid(body?.message))throw createError({statusCode:400,statusMessage:'Leitura invalida'})
  if(!chatWriteAllowed('read:'+actor.directoryId))throw createError({statusCode:429,statusMessage:'Aguarde antes de atualizar a leitura'})
  await requireChatMember(event,body.room,actor.directoryId)
  const conn=await hubDatabase(event).getConnection();let changed=false
  try{
    await conn.beginTransaction()
    await conn.execute('SELECT id FROM hub_chat_rooms WHERE id=? FOR UPDATE',[body.room])
    const [target]=await conn.execute<RowDataPacket[]>(CHAT_READ_ADVANCES_SQL,[actor.directoryId,body.room,body.message])
    if(!target.length)throw createError({statusCode:404,statusMessage:'Mensagem nao encontrada'})
    if(Number(target[0]!.advances)){await conn.execute(CHAT_MARK_READ_SQL,[actor.directoryId,body.room,body.message]);changed=true}
    await conn.commit()
  }catch(error){await conn.rollback();throw error}finally{conn.release()}
  if(changed)await notifyChat(event,body.room)
  return {ok:true}
})
