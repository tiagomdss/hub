import {chatIdentity} from '../../utils/chat-store'
import {chatRealtimeReady} from '../../utils/chat-events'
export default defineEventHandler(async event=>{
  await chatIdentity(event)
  if(!chatRealtimeReady())throw createError({statusCode:503,statusMessage:'Tempo real indisponivel. Use Atualizar enquanto reconectamos.'})
  const config=useRuntimeConfig(event).realtime,url=new URL(config.url)
  if(url.username||url.password||url.search||url.hash||url.protocol!=='wss:'&&!(url.protocol==='ws:'&&url.hostname==='127.0.0.1'))throw createError({statusCode:503,statusMessage:'Configuracao segura de tempo real pendente'})
  return {url:url.href}
})
