import type {H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {hubDatabase} from './hub-database'
import {ChatBudget,type createChatRealtime} from './realtime-core'
let hub:Awaited<ReturnType<typeof createChatRealtime>>|undefined
const writes=new ChatBudget()
export function setChatRealtime(value:typeof hub){hub=value}
export function chatRealtimeReady(){return !!hub}
export function chatWriteAllowed(actor:string){return writes.accept(actor,60)}
export async function notifyChat(event:H3Event,room:string){
  // Delivery is an invalidation hint, not the durable message. A lost hint is recovered on reconnect.
  try{const [members]=await hubDatabase(event).execute<RowDataPacket[]>('SELECT user_id FROM hub_chat_members WHERE room_id=?',[room]);hub?.publish(members.map(m=>m.user_id),{type:'changed',room})}catch{console.warn(JSON.stringify({event:'chat_notification_failed',at:new Date().toISOString()}))}
}
