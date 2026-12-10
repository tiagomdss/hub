import {AccessToken,TrackSource} from 'livekit-server-sdk'
import {chatCallSignals} from '../../utils/chat-call-signals'
import {requireHubModule} from '../../utils/hub-modules'
import {checkOrigin} from '../../utils/carbonio'
import {chatIdentity,requireChatMember} from '../../utils/chat-store'
import {mailJson} from '../../utils/mail-json'
import {chatCallGrant,checkedMediaUrl} from '../../utils/chat-call-policy'
const attempts=new Map<string,{count:number;until:number}>()
export default defineEventHandler(async event=>{
  requireHubModule(event,'calls')
  checkOrigin(event)
  const {actor}=await chatIdentity(event),body=await mailJson(event,1000)
  let grant
  try{grant=chatCallGrant(body?.room)}catch{throw createError({statusCode:400,statusMessage:'Conversa invalida'})}
  await requireChatMember(event,body.room,actor.directoryId)
  let invitation
  try{invitation=chatCallSignals.media(body.call,actor.directoryId,body.room)}catch{throw createError({statusCode:403,statusMessage:'Aceite uma chamada ativa antes de entrar.'})}
  grant.room='hub-call-'+invitation.id
  const now=Date.now()
  for(const [key,item] of attempts)if(item.until<now)attempts.delete(key)
  const attempt=attempts.get(actor.directoryId)||{count:0,until:now+60000}
  attempts.set(actor.directoryId,attempt)
  if(++attempt.count>12)throw createError({statusCode:429,statusMessage:'Aguarde um minuto antes de conectar novamente'})
  const config=useRuntimeConfig(event).livekit
  if(!config.apiKey||config.apiSecret.length<32||!config.url)throw createError({statusCode:503,statusMessage:'Servidor de chamadas ainda nao configurado'})
  let url:string
  try{url=checkedMediaUrl(config.url)}catch{throw createError({statusCode:503,statusMessage:'Endereco do servidor de chamadas invalido'})}
  // No room-management grant is ever sent to the browser. UUID identity comes only from the session/directory.
  const token=new AccessToken(config.apiKey,config.apiSecret,{identity:actor.directoryId,name:actor.name,ttl:90})
  token.addGrant({...grant,canPublishSources:invitation.video?[TrackSource.MICROPHONE,TrackSource.CAMERA,TrackSource.SCREEN_SHARE,TrackSource.SCREEN_SHARE_AUDIO]:[TrackSource.MICROPHONE]})
  return {url,token:await token.toJwt(),expiresIn:90}
})
