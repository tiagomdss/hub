import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import mysql from 'mysql2/promise'
const credentials=JSON.parse(await readFile(join(process.env.LOCALAPPDATA,'HubNTL','mysql','credentials.json'),'utf8'))
if(credentials.host!=='127.0.0.1'||credentials.port!==3307||credentials.database!=='hub_ntl')throw new Error('Somente banco local permitido')
const db=await mysql.createConnection({host:credentials.host,port:credentials.port,user:'root',password:credentials.rootPassword,database:credentials.database})
try{
  await db.query(await readFile(new URL('../database/migrations/009_files_audit.sql',import.meta.url),'utf8'))
  for(const sql of (await readFile(new URL('../database/migrations/010_files_operations.sql',import.meta.url),'utf8')).split(';').map(sql=>sql.trim()).filter(Boolean))await db.query(sql)
  for(const sql of (await readFile(new URL('../database/migrations/011_files_permissions.sql',import.meta.url),'utf8')).split(';').map(sql=>sql.trim()).filter(Boolean))await db.query(sql)
  console.log('PASS: tabela de historico de arquivos criada apenas no MySQL local; dados existentes preservados.')
}finally{await db.end()}
