import type {RowDataPacket} from 'mysql2/promise'
import {checkOrigin} from '../../utils/carbonio'
import {chatIdentity} from '../../utils/chat-store'
import {hubDatabase} from '../../utils/hub-database'
import {mailJson} from '../../utils/mail-json'
import {chatUuid} from '../../../shared/chat'
import {notifyChat,chatWriteAllowed} from '../../utils/chat-events'
import {CHAT_DELIVERY_ADVANCES_SQL,CHAT_MARK_DELIVERED_SQL} from '../../utils/chat-delivery-sql'
export default defineEventHandler(async event=>{
  checkOrigin(event)
  const {actor}=await chatIdentity(event),body=await mailJson(event,25000)
  if(!Array.isArray(body?.markers)||!body.markers.length||body.markers.length>200||body.markers.some((m:any)=>!chatUuid(m?.room)||!chatUuid(m?.message)))throw createError({statusCode:400})
  if(!chatWriteAllowed('delivery:'+actor.directoryId))throw createError({statusCode:429})
  const markers=body.markers as {room:string;message:string}[]
  if(new Set(markers.map(m=>m.room)).size!==markers.length)throw createError({statusCode:400})
  markers.sort((a,b)=>a.room.localeCompare(b.room))
  const conn=await hubDatabase(event).getConnection(),changed:string[]=[]
  try{
    await conn.beginTransaction()
    for(const marker of markers){
      const [membership]=await conn.execute<RowDataPacket[]>('SELECT user_id FROM hub_chat_members WHERE room_id=? AND user_id=?',[marker.room,actor.directoryId])
      if(!membership.length)throw createError({statusCode:404})
      await conn.execute('SELECT id FROM hub_chat_rooms WHERE id=? FOR UPDATE',[marker.room])
      const [target]=await conn.execute<RowDataPacket[]>(CHAT_DELIVERY_ADVANCES_SQL,[actor.directoryId,marker.room,marker.message])
      if(!target.length)throw createError({statusCode:404})
      if(Number(target[0]!.advances)){await conn.execute(CHAT_MARK_DELIVERED_SQL,[actor.directoryId,marker.room,marker.message]);changed.push(marker.room)}
    }
    await conn.commit()
  }catch(error){await conn.rollback();throw error}finally{conn.release()}
  for(const room of changed)await notifyChat(event,room)
  return {ok:true}
})
