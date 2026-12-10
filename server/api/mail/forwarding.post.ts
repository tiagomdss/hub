import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {mailJson} from '../../utils/mail-json'
import {forwardingKeys,forwardingSettings,forwardingPayload} from '../../utils/mail-forwarding'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event,10000)
  let pref:ReturnType<typeof forwardingPayload>
  try{pref=forwardingPayload(body,user.email)}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Configuração inválida'})}
  if(writing.has(user))throw createError({statusCode:409,statusMessage:'Gravação em andamento. Atualize antes de repetir.'})
  writing.add(user);let started=false,accepted=false
  try{
    const read=async()=>forwardingSettings(await soap(event,'GetPrefsRequest',{pref:forwardingKeys.map(name=>({name}))},user.token))
    const previous=await read()
    if(previous.version!==body.version)throw createError({statusCode:409,statusMessage:'O encaminhamento mudou. Atualize antes de salvar.'})
    started=true
    await soap(event,'ModifyPrefsRequest',{pref},user.token)
    accepted=true
    const saved=await read()
    const normalize=(value:string)=>value.split(/[;,\s]+/).filter(Boolean).map(item=>item.toLowerCase()).sort().join(',')
    if(normalize(saved.addresses)!==normalize(pref[0]!._content)||!saved.keepCopy)throw new Error('Unconfirmed')
    return saved
  }catch(e:any){if(started&&!accepted&&e.data?.preferencesRejected)throw e;if(started)throw createError({statusCode:502,statusMessage:'Resultado não confirmado. Atualize para consultar o servidor antes de repetir.'});throw e}
  finally{writing.delete(user)}
})
