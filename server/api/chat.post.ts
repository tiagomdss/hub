import type {RowDataPacket} from 'mysql2/promise'
import {checkOrigin} from '../utils/carbonio'
import {mailJson} from '../utils/mail-json'
import {chatIdentity,directChatKey,requireChatMember} from '../utils/chat-store'
import {hubDatabase} from '../utils/hub-database'
import {chatText,chatUuid} from '../../shared/chat'
import {chatWriteAllowed,notifyChat} from '../utils/chat-events'
export default defineEventHandler(async event=>{
  checkOrigin(event)
  const {actor,contacts}=await chatIdentity(event),body=await mailJson(event,40000)
  if(!chatWriteAllowed(actor.directoryId))throw createError({statusCode:429,statusMessage:'Muitas operacoes. Aguarde um minuto.'})
  if(!body||!chatUuid(body.id))throw createError({statusCode:400,statusMessage:'Identificador invalido'})
  const db=hubDatabase(event)
  if(body.action==='send'){
    let text:string
    try{text=chatText(body.text)}catch{throw createError({statusCode:400,statusMessage:'Escreva uma mensagem de ate 8000 caracteres'})}
    if(!chatUuid(body.room))throw createError({statusCode:400,statusMessage:'Conversa invalida'})
    await requireChatMember(event,body.room,actor.directoryId)
    const conn=await db.getConnection()
    let committed=false
    try{
      await conn.beginTransaction()
      // A room lock serializes sends and retries, including a lost HTTP acknowledgement.
      await conn.execute('SELECT id FROM hub_chat_rooms WHERE id=? FOR UPDATE',[body.room])
      const [existing]=await conn.execute<RowDataPacket[]>('SELECT room_id,sender_id,body FROM hub_chat_messages WHERE id=?',[body.id])
      if(existing.length){if(existing[0]!.room_id!==body.room||existing[0]!.sender_id!==actor.directoryId||existing[0]!.body!==text)throw createError({statusCode:409,statusMessage:'Identificador de envio ja utilizado'})}
      else{
        await conn.execute('INSERT INTO hub_chat_messages (id,room_id,sender_id,body) VALUES (?,?,?,?)',[body.id,body.room,actor.directoryId,text])
        await conn.execute('UPDATE hub_chat_rooms SET updated_at=CURRENT_TIMESTAMP(3) WHERE id=?',[body.room])
      }
      const [stored]=await conn.execute<RowDataPacket[]>('SELECT created_at FROM hub_chat_messages WHERE id=?',[body.id])
      await conn.commit();committed=true;return {id:body.id,created:stored[0]!.created_at}
    }catch(error){await conn.rollback();throw error}finally{conn.release();if(committed)await notifyChat(event,body.room)}
  }
  if(body.action!=='create'||!['direct','group'].includes(body.kind)||!Array.isArray(body.members)||body.members.length>149)throw createError({statusCode:400,statusMessage:'Conversa invalida'})
  const ids=[...new Set<unknown>(body.members)]
  if(!ids.length||ids.some(id=>!chatUuid(id)||id===actor.directoryId)||body.kind==='direct'&&ids.length!==1)throw createError({statusCode:400,statusMessage:'Selecione os participantes'})
  const members=ids.map(id=>contacts.find(c=>c.directoryId===id))
  if(members.some(c=>!c))throw createError({statusCode:400,statusMessage:'Participante fora do diretorio'})
  let title=''
  if(body.kind==='group')try{title=chatText(body.title,100)}catch{throw createError({statusCode:400,statusMessage:'Informe o nome do grupo'})}
  const direct=body.kind==='direct'?directChatKey([actor.directoryId,...ids as string[]]):null
  const conn=await db.getConnection()
  let committed=false
  try{
    await conn.beginTransaction()
    const [previous]=await conn.execute<RowDataPacket[]>('SELECT id,owner_id FROM hub_chat_rooms WHERE id=? OR direct_key=? FOR UPDATE',[body.id,direct])
    if(previous.length){await requireChatMember(event,previous[0]!.id,actor.directoryId);await conn.commit();return {id:previous[0]!.id}}
    await conn.execute('INSERT INTO hub_chat_rooms (id,kind,title,owner_id,direct_key) VALUES (?,?,?,?,?)',[body.id,body.kind,title,actor.directoryId,direct])
    for(const member of [actor,...members])await conn.execute('INSERT INTO hub_chat_members (room_id,user_id,display_name) VALUES (?,?,?)',[body.id,member!.directoryId,member!.name])
    await conn.commit();committed=true;return {id:body.id}
  }catch(error){await conn.rollback();throw error}finally{conn.release();if(committed)await notifyChat(event,body.id)}
})
