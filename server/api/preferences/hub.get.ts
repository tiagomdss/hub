import {createHash} from 'node:crypto'
import type {RowDataPacket} from 'mysql2/promise'
import {createError,setHeader} from 'h3'
import {session} from '../../utils/carbonio'
import {hubDatabase} from '../../utils/hub-database'
import {defaultAccountSettings,validateAccountSettings,type AccountSettings} from '../../../shared/account-settings'
export default defineEventHandler(async (event):Promise<{settings:AccountSettings;version:number}>=>{
  setHeader(event,'Cache-Control','private, no-store')
  const user=session(event),key=createHash('sha256').update(user.email.toLowerCase()).digest('hex')
  try{const [rows]=await hubDatabase(event).execute<RowDataPacket[]>('SELECT payload,version FROM hub_user_preferences WHERE user_key=? AND namespace=?',[key,'hub'])
    const row=rows[0];return row?{settings:validateAccountSettings(typeof row.payload==='string'?JSON.parse(row.payload):row.payload),version:Number(row.version)}:{settings:defaultAccountSettings(),version:0}
  }catch{throw createError({statusCode:503,statusMessage:'Não foi possível carregar as configurações do banco'})}
})
