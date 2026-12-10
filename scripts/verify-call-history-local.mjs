import mysql from 'mysql2/promise'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {CHAT_CALL_HISTORY_SQL,applyCallResponse} from '../server/utils/chat-call-history.ts'
if(process.env.NUXT_MYSQL_HOST!=='127.0.0.1'||Number(process.env.NUXT_MYSQL_PORT)!==3307)throw new Error('Local database only')
const db=await mysql.createConnection({host:process.env.NUXT_MYSQL_HOST,port:Number(process.env.NUXT_MYSQL_PORT),database:process.env.NUXT_MYSQL_DATABASE,user:process.env.NUXT_MYSQL_USER,password:process.env.NUXT_MYSQL_PASSWORD})
const room=randomUUID(),a=randomUUID(),b=randomUUID(),outsider=randomUUID(),call=randomUUID()
try{
  await db.beginTransaction()
  await db.execute('INSERT INTO hub_chat_rooms(id,kind,title,owner_id) VALUES (?,?,?,?)',[room,'direct','Synthetic',a])
  for(const user of [a,b])await db.execute('INSERT INTO hub_chat_members(room_id,user_id,display_name) VALUES (?,?,?)',[room,user,user===a?'Synthetic A':'Synthetic B'])
  await db.execute('INSERT INTO hub_chat_calls(id,room_id,caller_id,caller_name,title,video,ring_until,expires_at) VALUES(?,?,?,?,?,?,?,?)',[call,room,a,'Synthetic A','Synthetic',false,new Date(Date.now()+45000),new Date(Date.now()+45000)])
  for(const user of [a,b])await db.execute('INSERT INTO hub_chat_call_participants(call_id,user_id,display_name,response) VALUES(?,?,?,?)',[call,user,user===a?'Synthetic A':'Synthetic B',user===a?'caller':'invited'])
  async function history(user){const [rows]=await db.execute(CHAT_CALL_HISTORY_SQL,[user,user,user,user]);return rows}
  assert.equal((await history(outsider)).length,0)
  assert.equal((await history(a))[0].title,'Synthetic B')
  assert.equal(Number((await history(a))[0].outgoing),1)
  assert.equal(Number((await history(b))[0].outgoing),0)
  await applyCallResponse(db,call,b,'accept',false)
  assert.ok((await history(a))[0].accepted)
  assert.equal((await history(b))[0].response,'accepted')
  await applyCallResponse(db,call,a,'end',true)
  assert.equal((await history(b))[0].reason,'ended')
  assert.ok((await history(b))[0].ended)
  await db.rollback()
  console.log('PASS: durable call metadata, caller/callee direction, names, acceptance/end and outsider isolation. Synthetic transaction rolled back; no real history changed.')
}finally{await db.rollback().catch(()=>{});await db.end()}
