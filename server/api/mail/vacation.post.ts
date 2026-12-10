import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {vacationKeys,vacationSettings,vacationPayload} from '../../utils/mail-preference-tools'
import {mailJson} from '../../utils/mail-json'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,50000)
  let pref:ReturnType<typeof vacationPayload>
  try{pref=vacationPayload(body)}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Configuração inválida'})}
  if(writing.has(user))throw createError({statusCode:409,statusMessage:'Já existe uma gravação em andamento'})
  writing.add(user)
  try{
    const previous=vacationSettings(await soap(event,'GetPrefsRequest',{pref:vacationKeys.map(name=>({name}))},user.token))
    if(previous.version!==body.version)throw createError({statusCode:409,statusMessage:'A resposta foi alterada. Atualize antes de salvar.'})
    await soap(event,'ModifyPrefsRequest',{pref},user.token)
    return {saved:true}
  }finally{writing.delete(user)}
})
