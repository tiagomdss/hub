import {getQuery,createError} from 'h3'
import {soap,session} from '../../utils/carbonio'
import {contactSuggestions} from '../../utils/mail-contacts'
import {directoryConfigured,directoryContacts,directoryAccountAllowed} from '../../utils/udm-directory'
const requests=new WeakMap<object,number[]>()
export default defineEventHandler(async event=>{
  const user=session(event),{q}=getQuery(event)
  if(typeof q!=='string'||q.trim().length<2||q.length>100||/[\r\n]/.test(q))throw createError({statusCode:400,statusMessage:'Digite entre 2 e 100 caracteres'})
  const now=Date.now(),recent=(requests.get(user)||[]).filter(time=>time>now-60000)
  if(recent.length>=60)throw createError({statusCode:429,statusMessage:'Aguarde um momento para buscar mais contatos'})
  requests.set(user,[...recent,now])
  const allowed=directoryAccountAllowed(event,user.email)
  const result=await soap(event,'AutoCompleteRequest',{name:q.trim(),includeGal:allowed?1:0,t:'account'},user.token)
  const personal=contactSuggestions(result.match)
  if(!directoryConfigured(event)||!allowed)return {contacts:personal}
  const term=q.trim().toLocaleLowerCase('pt-BR'),corporate=(await directoryContacts(event)).filter(item=>[item.name,item.email,item.uid].some(value=>value.toLocaleLowerCase('pt-BR').includes(term))).map(({name,email})=>({name,email}))
  return {contacts:[...new Map([...corporate,...personal].map(contact=>[contact.email.toLowerCase(),contact])).values()].slice(0,8)}
})
