import type {H3Event} from 'h3'
import type {PoolConnection,RowDataPacket} from 'mysql2/promise'
import {hubDatabase} from './hub-database.ts'
import type {ChatCallNotice} from '../../shared/chat-calls'
import {chatCallSignals} from './chat-call-signals.ts'
export async function recordCallStart(event:H3Event,call:ChatCallNotice,members:{id:string;name:string}[]){
  const conn=await hubDatabase(event).getConnection()
  try{
    await conn.beginTransaction()
    await conn.execute('INSERT INTO hub_chat_calls (id,room_id,caller_id,caller_name,title,video,ring_until,expires_at) VALUES (?,?,?,?,?,?,?,?)',[call.id,call.room,call.caller,call.name,call.title,call.video,new Date(call.expires),new Date(call.expires)])
    for(const member of members)await conn.execute('INSERT INTO hub_chat_call_participants (call_id,user_id,display_name,response) VALUES (?,?,?,?)',[call.id,member.id,member.name,member.id===call.caller?'caller':'invited'])
    await conn.commit()
  }catch(error){await conn.rollback();throw error}finally{conn.release()}
}
export async function recordCallResponse(event:H3Event,id:string,user:string,action:'accept'|'decline'|'end',ended:boolean){
  const conn=await hubDatabase(event).getConnection()
  try{
    await conn.beginTransaction()
    await applyCallResponse(conn,id,user,action,ended)
    await conn.commit()
  }catch(error){await conn.rollback();throw error}finally{conn.release()}
}
export async function applyCallResponse(conn:Pick<PoolConnection,'execute'>,id:string,user:string,action:'accept'|'decline'|'end',ended:boolean){
  await conn.execute('UPDATE hub_chat_call_participants SET response=?,responded_at=CURRENT_TIMESTAMP(3) WHERE call_id=? AND user_id=?',[action==='accept'?'accepted':action==='decline'?'declined':'left',id,user])
  if(action==='accept')await conn.execute('UPDATE hub_chat_calls SET accepted_at=COALESCE(accepted_at,CURRENT_TIMESTAMP(3)),expires_at=? WHERE id=? AND ended_at IS NULL',[new Date(Date.now()+7200000),id])
  if(ended)await conn.execute('UPDATE hub_chat_calls SET ended_at=CURRENT_TIMESTAMP(3),end_reason=IF(accepted_at IS NOT NULL,\'ended\',?) WHERE id=? AND ended_at IS NULL',[action==='decline'?'declined':'cancelled',id])
}
export const CHAT_CALL_HISTORY_SQL=`SELECT c.id,c.room_id AS room,c.video,c.started_at AS started,c.accepted_at AS accepted,c.ended_at AS ended,c.end_reason AS reason,c.ring_until AS ringUntil,c.expires_at AS expires,p.response,
 c.caller_id AS caller,(c.caller_id=?) AS outgoing,
 CASE WHEN r.kind='direct' THEN (SELECT other.display_name FROM hub_chat_call_participants other WHERE other.call_id=c.id AND other.user_id<>? LIMIT 1) ELSE c.title END AS title,r.kind,
 CASE WHEN r.kind='direct' THEN (SELECT other.user_id FROM hub_chat_call_participants other WHERE other.call_id=c.id AND other.user_id<>? LIMIT 1) ELSE NULL END AS avatarId
 FROM hub_chat_call_participants p JOIN hub_chat_calls c ON c.id=p.call_id JOIN hub_chat_rooms r ON r.id=c.room_id
 WHERE p.user_id=? ORDER BY c.started_at DESC,c.id DESC LIMIT 100`
export async function callHistory(event:H3Event,user:string){const [rows]=await hubDatabase(event).execute<RowDataPacket[]>(CHAT_CALL_HISTORY_SQL,[user,user,user,user]);return rows.map(row=>({...row,ongoing:chatCallSignals.has(row.id)}))}
