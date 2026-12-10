import {ServerResponse,type IncomingMessage} from 'node:http'
import {createEvent} from 'h3'

export function chatSocketEvent(req:IncomingMessage){
  const event=createEvent(req,new ServerResponse(req))
  // Upgrade requests bypass Nitro's HTTP middleware, which normally creates this context.
  event.context.nitro={errors:[]}
  return event
}
