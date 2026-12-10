import mysql from 'mysql2/promise'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {CHAT_UNREAD_SQL,CHAT_MARK_READ_SQL,CHAT_READ_ADVANCES_SQL} from '../server/utils/chat-unread-sql.ts'
import {CHAT_MESSAGES_SQL} from '../server/utils/chat-receipts-sql.ts'
import {CHAT_MARK_DELIVERED_SQL,CHAT_PENDING_DELIVERIES_SQL,CHAT_DELIVERY_ADVANCES_SQL} from '../server/utils/chat-delivery-sql.ts'
if(process.env.NUXT_MYSQL_HOST!=='127.0.0.1'||Number(process.env.NUXT_MYSQL_PORT)!==3307)throw new Error('Local database only')
const db=await mysql.createConnection({host:process.env.NUXT_MYSQL_HOST,port:Number(process.env.NUXT_MYSQL_PORT),database:process.env.NUXT_MYSQL_DATABASE,user:process.env.NUXT_MYSQL_USER,password:process.env.NUXT_MYSQL_PASSWORD})
const room=randomUUID(),a=randomUUID(),b=randomUUID(),c=randomUUID(),outsider=randomUUID(),first=randomUUID(),second=randomUUID(),own=randomUUID()
async function unread(user){const [rows]=await db.execute(CHAT_UNREAD_SQL,[user,user]);return rows.reduce((sum,r)=>sum+Number(r.unread),0)}
try{
  await db.beginTransaction()
  await db.execute('INSERT INTO hub_chat_rooms (id,kind,title,owner_id) VALUES (?,?,?,?)',[room,'group','Synthetic notification test',a])
  for(const user of [a,b,c])await db.execute('INSERT INTO hub_chat_members (room_id,user_id,display_name) VALUES (?,?,?)',[room,user,'Synthetic user'])
  for(const [id,sender,created] of [[first,b,'2026-01-01 10:00:00.000'],[second,b,'2026-01-01 10:00:01.000'],[own,a,'2026-01-01 10:00:02.000']])await db.execute('INSERT INTO hub_chat_messages (id,room_id,sender_id,body,created_at) VALUES (?,?,?,?,?)',[id,room,sender,'Synthetic text',created])
  assert.equal(await unread(a),2);assert.equal(await unread(b),1);assert.equal(await unread(outsider),0)
  async function receipt(user,id){const [rows]=await db.execute(CHAT_MESSAGES_SQL,[user,user,user,room]);return rows.find(row=>row.id===id)}
  assert.equal(Number((await receipt(b,first)).recipientCount),2)
  assert.equal(Number((await receipt(b,first)).readCount),0)
  assert.equal(Number((await receipt(a,first)).recipientCount),0)
  assert.equal(Number((await receipt(b,first)).deliveredCount),0)
  const [pending]=await db.execute(CHAT_PENDING_DELIVERIES_SQL,[a]);assert.equal(pending.length,2)
  await db.execute(CHAT_MARK_DELIVERED_SQL,[a,room,second])
  assert.equal(Number((await receipt(b,first)).deliveredCount),1)
  assert.equal(Number((await receipt(b,first)).readCount),0)
  assert.equal(await unread(a),2)
  await db.execute(CHAT_MARK_DELIVERED_SQL,[a,room,first])
  const [deliveryOld]=await db.execute(CHAT_DELIVERY_ADVANCES_SQL,[a,room,first]);assert.equal(Number(deliveryOld[0].advances),0)
  const [delivered]=await db.execute(CHAT_PENDING_DELIVERIES_SQL,[a]);assert.equal(delivered.length,0)
  await db.execute(CHAT_MARK_DELIVERED_SQL,[c,room,second])
  assert.equal(Number((await receipt(b,first)).deliveredCount),2)
  await db.execute(CHAT_MARK_READ_SQL,[a,room,first]);assert.equal(await unread(a),1)
  assert.equal(Number((await receipt(b,first)).readCount),1)
  assert.equal(Number((await receipt(b,second)).readCount),0)
  await db.execute(CHAT_MARK_READ_SQL,[a,room,second]);assert.equal(await unread(a),0)
  await db.execute(CHAT_MARK_READ_SQL,[a,room,first]);assert.equal(await unread(a),0)
  const [old]=await db.execute(CHAT_READ_ADVANCES_SQL,[a,room,first]);assert.equal(Number(old[0].advances),0)
  const [same]=await db.execute(CHAT_READ_ADVANCES_SQL,[a,room,second]);assert.equal(Number(same[0].advances),0)
  assert.equal(await unread(b),1)
  await db.execute(CHAT_MARK_READ_SQL,[c,room,second])
  assert.equal(Number((await receipt(b,first)).readCount),2)
  assert.equal(Number((await receipt(b,second)).readCount),2)
  await db.rollback()
  console.log('PASS: unread isolation, monotonic cursors, duplicate-read suppression, sender-only aggregate receipts, partial/all group reads, rollback. No real conversations changed.')
}finally{await db.rollback().catch(()=>{});await db.end()}
