import type {RowDataPacket} from 'mysql2/promise'
import {chatIdentity} from '../../utils/chat-store'
import {hubDatabase} from '../../utils/hub-database'
import {CHAT_PENDING_DELIVERIES_SQL} from '../../utils/chat-delivery-sql'
export default defineEventHandler(async event=>{
  const {actor}=await chatIdentity(event)
  setHeader(event,'Cache-Control','private, no-store')
  const [messages]=await hubDatabase(event).execute<RowDataPacket[]>(CHAT_PENDING_DELIVERIES_SQL,[actor.directoryId])
  return {messages}
})
