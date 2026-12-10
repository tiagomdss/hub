import {createHash} from 'node:crypto'
import {setHeader} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {session} from '../../utils/carbonio'
import {hubDatabase} from '../../utils/hub-database'
import {mailPreferenceDefaults,validateMailPreferences,type MailPreferences} from '../../../shared/mail-preferences'
export default defineEventHandler(async (event):Promise<{preferences:MailPreferences;version:number}>=>{
  setHeader(event,'Cache-Control','private, no-store')
  const user=session(event),key=createHash('sha256').update(user.email.toLowerCase()).digest('hex')
  const [rows]=await hubDatabase(event).execute<RowDataPacket[]>('SELECT payload,version FROM hub_user_preferences WHERE user_key=? AND namespace=?',[key,'mail'])
  const row=rows[0]
  return row?{preferences:validateMailPreferences(typeof row.payload==='string'?JSON.parse(row.payload):row.payload),version:Number(row.version)}:{preferences:{...mailPreferenceDefaults},version:0}
})
