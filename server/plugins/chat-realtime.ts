import {chatSocketEvent} from '../utils/chat-socket-event.ts'
import {createChatRealtime} from '../utils/realtime-core'
import {chatIdentity} from '../utils/chat-store'
import {session} from '../utils/carbonio'
import {onSessionRevoked} from '../utils/session-events'
import {setChatRealtime} from '../utils/chat-events'
import {hubModules} from '../utils/hub-modules'
export default defineNitroPlugin(async app=>{
  if(!hubModules().chat)return
  const config=useRuntimeConfig().realtime
  try{
    const hub=await createChatRealtime({port:Number(config.port),origin:config.origin,async authorize(req){
      const event=chatSocketEvent(req),user=session(event),{actor}=await chatIdentity(event)
      return {id:actor.directoryId,valid:()=>{try{return session(event)===user}catch{return false}}}
    },audit:reason=>console.warn(JSON.stringify({event:'chat_ws_security',reason,at:new Date().toISOString()}))})
    setChatRealtime(hub)
    const unsubscribe=onSessionRevoked(()=>hub.revalidate())
    app.hooks.hook('close',async()=>{setChatRealtime(undefined);unsubscribe();await hub.close()})
  }catch{console.warn(JSON.stringify({event:'chat_ws_unavailable',at:new Date().toISOString()}))}
})
