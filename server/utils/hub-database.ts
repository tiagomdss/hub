import {createPool,type Pool} from 'mysql2/promise'
import {createError,type H3Event} from 'h3'
import {readFileSync} from 'node:fs'
let pool:Pool|undefined
export function hubDatabase(event:H3Event){
  if(pool)return pool
  const config=useRuntimeConfig(event).mysql
  if(!config.host||!config.database||!config.user||!config.password)throw createError({statusCode:503,statusMessage:'Banco de preferências não configurado'})
  const ssl=config.caFile?{ca:readFileSync(config.caFile,'utf8'),rejectUnauthorized:true,verifyIdentity:true}:undefined
  pool=createPool({host:config.host,port:Number(config.port),database:config.database,user:config.user,password:config.password,ssl,connectionLimit:4,connectTimeout:5000,charset:'utf8mb4',multipleStatements:false})
  return pool
}
