import type {H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {hubDatabase} from './hub-database'
import {CHAT_UNREAD_SQL} from './chat-unread-sql'
export async function chatNotifications(event:H3Event,user:string){
  const [rows]=await hubDatabase(event).execute<RowDataPacket[]>(CHAT_UNREAD_SQL,[user,user])
  return {total:rows.reduce((sum,r)=>sum+Number(r.unread),0),items:rows.slice(0,100).map(r=>({room:r.id,title:r.title,unread:Number(r.unread),updated:r.updated}))}
}
