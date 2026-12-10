import {createHash} from 'node:crypto'
import {createError,type H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {session} from './carbonio'
import {directoryAccountAllowed,directoryContacts} from './udm-directory'
import {hubDatabase} from './hub-database'
import {requireHubModule} from './hub-modules'
export async function chatIdentity(event:H3Event) {
  requireHubModule(event,'chat')
  const user=session(event)
  if(!directoryAccountAllowed(event,user.email))throw createError({statusCode:403,statusMessage:'Chat restrito ao diretorio corporativo'})
  const contacts=await directoryContacts(event)
  const matches=contacts.filter(contact=>contact.email.toLowerCase()===user.email.toLowerCase())
  if(matches.length!==1)throw createError({statusCode:403,statusMessage:'Identidade corporativa nao confirmada para o Chat'})
  return {actor:matches[0]!,contacts}
}
export async function requireChatMember(event:H3Event,room:string,user:string) {
  const [rows]=await hubDatabase(event).execute<RowDataPacket[]>('SELECT user_id FROM hub_chat_members WHERE room_id=? AND user_id=?',[room,user])
  if(!rows.length)throw createError({statusCode:404,statusMessage:'Conversa nao encontrada'})
}
export function directChatKey(users:string[]){return createHash('sha256').update([...users].sort().join(':')).digest('hex')}
