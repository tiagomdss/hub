import mysql from 'mysql2/promise'
import {randomBytes} from 'node:crypto'
const db=await mysql.createConnection({host:process.env.NUXT_MYSQL_HOST,port:Number(process.env.NUXT_MYSQL_PORT),database:process.env.NUXT_MYSQL_DATABASE,user:process.env.NUXT_MYSQL_USER,password:process.env.NUXT_MYSQL_PASSWORD})
const first=randomBytes(32).toString('hex'),second=randomBytes(32).toString('hex')
try{
  await db.beginTransaction()
  await db.execute('INSERT INTO hub_user_preferences (user_key,namespace,payload) VALUES (?,?,?),(?,?,?)',[first,'hub',JSON.stringify({theme:'dark',templates:[{name:'Private A'}]}),second,'hub',JSON.stringify({theme:'light',templates:[]})])
  const [a]=await db.execute('SELECT payload,version FROM hub_user_preferences WHERE user_key=? AND namespace=?',[first,'hub'])
  const [b]=await db.execute('SELECT payload,version FROM hub_user_preferences WHERE user_key=? AND namespace=?',[second,'hub'])
  if(a[0].payload.theme!=='dark'||b[0].payload.theme!=='light'||b[0].payload.templates.length)throw new Error('Account isolation failed')
  const [saved]=await db.execute('UPDATE hub_user_preferences SET payload=?,version=version+1 WHERE user_key=? AND namespace=? AND version=?',[JSON.stringify({theme:'system'}),first,'hub',1])
  const [stale]=await db.execute('UPDATE hub_user_preferences SET payload=?,version=version+1 WHERE user_key=? AND namespace=? AND version=?',[JSON.stringify({theme:'light'}),first,'hub',1])
  if(saved.affectedRows!==1||stale.affectedRows!==0)throw new Error('Conflict protection failed')
  await db.rollback()
  const [remaining]=await db.execute('SELECT user_key FROM hub_user_preferences WHERE user_key IN (?,?)',[first,second])
  if(remaining.length)throw new Error('Test cleanup failed')
  console.log('PASS: JSON persistence, account isolation, optimistic locking, rollback. No real preferences changed.')
}finally{await db.rollback().catch(()=>{});await db.end()}
