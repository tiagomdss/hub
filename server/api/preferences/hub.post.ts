import {createHash} from 'node:crypto'
import type {ResultSetHeader} from 'mysql2/promise'
import {createError} from 'h3'
import {session,checkOrigin} from '../../utils/carbonio'
import {hubDatabase} from '../../utils/hub-database'
import {mailJson} from '../../utils/mail-json'
import {validateAccountSettings} from '../../../shared/account-settings'
export default defineEventHandler(async (event):Promise<{version:number}>=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,4200000)
  let settings
  try{settings=validateAccountSettings(body.settings);if(!Number.isSafeInteger(body.version)||body.version<0)throw new Error()}catch{throw createError({statusCode:400,statusMessage:'Configurações inválidas'})}
  if(body.account!==user.email.toLowerCase())throw createError({statusCode:403,statusMessage:'A conta mudou. Reconecte antes de salvar.'})
  const key=createHash('sha256').update(user.email.toLowerCase()).digest('hex')
  try{const db=hubDatabase(event)
    if(body.version===0)await db.execute('INSERT INTO hub_user_preferences (user_key,namespace,payload) VALUES (?,?,?)',[key,'hub',JSON.stringify(settings)])
    else{const [result]=await db.execute<ResultSetHeader>('UPDATE hub_user_preferences SET payload=?,version=version+1 WHERE user_key=? AND namespace=? AND version=?',[JSON.stringify(settings),key,'hub',body.version]);if(result.affectedRows!==1)throw createError({statusCode:409})}
    return {version:body.version+1}
  }catch(e:any){if(e.code==='ER_DUP_ENTRY'||e.statusCode===409)throw createError({statusCode:409,statusMessage:'As configurações mudaram em outra janela. Reconecte para atualizar.'});throw createError({statusCode:503,statusMessage:'Não foi possível confirmar o salvamento no banco'})}
})
