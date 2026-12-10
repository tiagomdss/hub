import mysql from 'mysql2/promise'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
if(process.env.NUXT_MYSQL_HOST!=='127.0.0.1'||Number(process.env.NUXT_MYSQL_PORT)!==3307)throw new Error('Local database only')
const db=await mysql.createConnection({host:process.env.NUXT_MYSQL_HOST,port:Number(process.env.NUXT_MYSQL_PORT),database:process.env.NUXT_MYSQL_DATABASE,user:process.env.NUXT_MYSQL_USER,password:process.env.NUXT_MYSQL_PASSWORD})
const room=randomUUID(),member=randomUUID(),outsider=randomUUID(),message=randomUUID()
try{
  await db.beginTransaction()
  await db.execute('INSERT INTO hub_chat_rooms (id,kind,title,owner_id) VALUES (?,?,?,?)',[room,'group','Synthetic test',member])
  await db.execute('INSERT INTO hub_chat_members (room_id,user_id,display_name) VALUES (?,?,?)',[room,member,'Synthetic user'])
  await db.execute('INSERT INTO hub_chat_messages (id,room_id,sender_id,body) VALUES (?,?,?,?)',[message,room,member,'Olá <b>texto</b>'])
  const [rows]=await db.execute('SELECT body FROM hub_chat_messages WHERE room_id=?',[room])
  assert.equal(rows[0].body,'Olá <b>texto</b>')
  const [denied]=await db.execute('SELECT user_id FROM hub_chat_members WHERE room_id=? AND user_id=?',[room,outsider])
  assert.equal(denied.length,0)
  await assert.rejects(()=>db.execute('INSERT INTO hub_chat_messages (id,room_id,sender_id,body) VALUES (?,?,?,?)',[randomUUID(),room,outsider,'Denied']),e=>e.code==='ER_NO_REFERENCED_ROW_2')
  await assert.rejects(()=>db.execute('INSERT INTO hub_chat_messages (id,room_id,sender_id,body) VALUES (?,?,?,?)',[message,room,member,'Duplicate']),e=>e.code==='ER_DUP_ENTRY')
  await db.rollback()
  const [remaining]=await db.execute('SELECT id FROM hub_chat_rooms WHERE id=?',[room])
  assert.equal(remaining.length,0)
  console.log('PASS: chat tables, UTF-8 persistence, membership lookup, outsider FK rejection, duplicate ID rejection, rollback. Synthetic data only.')
}finally{await db.rollback().catch(()=>{});await db.end()}
