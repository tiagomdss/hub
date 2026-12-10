import {chatIdentity} from '../../utils/chat-store'
import {callHistory} from '../../utils/chat-call-history'
import {requireHubModule} from '../../utils/hub-modules'
export default defineEventHandler(async event=>{
  requireHubModule(event,'calls')
  const {actor}=await chatIdentity(event)
  setHeader(event,'Cache-Control','private, no-store')
  return {calls:await callHistory(event,actor.directoryId)}
})
