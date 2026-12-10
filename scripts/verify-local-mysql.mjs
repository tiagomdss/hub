import mysql from 'mysql2/promise'
import {randomBytes} from 'node:crypto'
const connection=await mysql.createConnection({host:process.env.NUXT_MYSQL_HOST,port:Number(process.env.NUXT_MYSQL_PORT),database:process.env.NUXT_MYSQL_DATABASE,user:process.env.NUXT_MYSQL_USER,password:process.env.NUXT_MYSQL_PASSWORD})
try{
  const [rows]=await connection.query('SELECT VERSION() AS version, DATABASE() AS db')
  const [migrations]=await connection.query('SELECT version FROM hub_schema_migrations ORDER BY version')
  await connection.beginTransaction()
  const key=randomBytes(32).toString('hex')
  await connection.execute('INSERT INTO hub_user_preferences (user_key,namespace,payload) VALUES (?,?,?)',[key,'verification',JSON.stringify({test:true})])
  const [saved]=await connection.execute('SELECT payload,version FROM hub_user_preferences WHERE user_key=? AND namespace=?',[key,'verification'])
  if(saved.length!==1||saved[0].version!==1)throw new Error('Read/write verification failed')
  await connection.rollback()
  const [remaining]=await connection.execute('SELECT user_key FROM hub_user_preferences WHERE user_key=?',[key])
  if(remaining.length)throw new Error('Rollback verification failed')
  const [grants]=await connection.query('SHOW GRANTS FOR CURRENT_USER()')
  if(JSON.stringify(grants).includes('ALL PRIVILEGES'))throw new Error('Excess privileges')
  console.log(JSON.stringify({database:rows[0].db,version:rows[0].version,migrations:migrations.map(item=>item.version),readWrite:'passed',rollback:'passed',leastPrivilege:'passed'}))
}finally{await connection.end()}
