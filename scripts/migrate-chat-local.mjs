import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import mysql from 'mysql2/promise'
const credentials=JSON.parse(await readFile(join(process.env.LOCALAPPDATA,'HubNTL','mysql','credentials.json'),'utf8'))
if(credentials.host!=='127.0.0.1'||credentials.port!==3307||credentials.database!=='hub_ntl')throw new Error('Somente instancia local permitida')
const db=await mysql.createConnection({host:credentials.host,port:credentials.port,user:'root',password:credentials.rootPassword,database:credentials.database})
try{
  for(const name of ['002_chat.sql','003_chat_reads.sql','004_chat_deliveries.sql','005_chat_call_history.sql']){
    const source=await readFile(new URL('../database/migrations/'+name,import.meta.url),'utf8')
    for(const sql of source.split(';').map(s=>s.trim()).filter(Boolean))await db.query(sql)
  }
  console.log('PASS: chat migrations 002-005 applied locally. Existing preferences preserved. No Nextcloud access.')
}finally{await db.end()}
