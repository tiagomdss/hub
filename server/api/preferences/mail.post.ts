import {createHash} from 'node:crypto'
import type {ResultSetHeader} from 'mysql2/promise'
import {createError} from 'h3'
import {session,checkOrigin} from '../../utils/carbonio'
import {hubDatabase} from '../../utils/hub-database'
import {mailJson} from '../../utils/mail-json'
import {validateMailPreferences} from '../../../shared/mail-preferences'
export default defineEventHandler(async (event):Promise<{version:number}>=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,6000)
  if(body.account!==user.email.toLowerCase())throw createError({statusCode:403,statusMessage:'A conta mudou. Reconecte antes de salvar.'})
  let preferences
  try{preferences=validateMailPreferences(body.preferences);if(!Number.isSafeInteger(body.version)||body.version<0)throw new Error()}catch{throw createError({statusCode:400,statusMessage:'Preferências inválidas'})}
  const key=createHash('sha256').update(user.email.toLowerCase()).digest('hex'),db=hubDatabase(event)
  if(body.version===0){
    try{await db.execute('INSERT INTO hub_user_preferences (user_key,namespace,payload) VALUES (?,?,?)',[key,'mail',JSON.stringify(preferences)])}catch(e:any){if(e.code==='ER_DUP_ENTRY')throw createError({statusCode:409,statusMessage:'Preferências alteradas em outra janela. Reconecte para atualizar.'});throw createError({statusCode:503,statusMessage:'Não foi possível salvar as preferências'})}
  }else{
    const [result]=await db.execute<ResultSetHeader>('UPDATE hub_user_preferences SET payload=?,version=version+1 WHERE user_key=? AND namespace=? AND version=?',[JSON.stringify(preferences),key,'mail',body.version])
    if(result.affectedRows!==1)throw createError({statusCode:409,statusMessage:'Preferências alteradas em outra janela. Reconecte para atualizar.'})
  }
  return {version:body.version+1}
})
