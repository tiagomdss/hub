import type {RowDataPacket} from 'mysql2/promise'
import {chatIdentity,requireChatMember} from '../utils/chat-store'
import {hubDatabase} from '../utils/hub-database'
import {chatUuid} from '../../shared/chat'
import {CHAT_MESSAGES_SQL} from '../utils/chat-receipts-sql'
export default defineEventHandler(async event=>{
  const {actor,contacts}=await chatIdentity(event),db=hubDatabase(event),query=getQuery(event)
  if(query.room!==undefined){
    if(!chatUuid(query.room))throw createError({statusCode:400,statusMessage:'Conversa invalida'})
    await requireChatMember(event,query.room,actor.directoryId)
    const [rows]=await db.execute<RowDataPacket[]>(CHAT_MESSAGES_SQL,[actor.directoryId,actor.directoryId,actor.directoryId,query.room])
    return {messages:rows.reverse()}
  }
  const [rooms]=await db.execute<RowDataPacket[]>(`SELECT r.id,r.kind,CASE WHEN r.kind='direct' THEN (SELECT display_name FROM hub_chat_members WHERE room_id=r.id AND user_id<>? LIMIT 1) ELSE r.title END AS title,CASE WHEN r.kind='direct' THEN (SELECT user_id FROM hub_chat_members WHERE room_id=r.id AND user_id<>? LIMIT 1) ELSE NULL END AS avatarId,COALESCE((SELECT body FROM hub_chat_messages WHERE room_id=r.id ORDER BY created_at DESC,id DESC LIMIT 1),'') AS preview,r.updated_at AS updated FROM hub_chat_rooms r JOIN hub_chat_members p ON p.room_id=r.id WHERE p.user_id=? ORDER BY r.updated_at DESC,r.id LIMIT 200`,[actor.directoryId,actor.directoryId,actor.directoryId])
  return {me:actor.directoryId,rooms,contacts:contacts.filter(c=>c.directoryId!==actor.directoryId).map(c=>({id:c.directoryId,name:c.name,email:c.email}))}
})
