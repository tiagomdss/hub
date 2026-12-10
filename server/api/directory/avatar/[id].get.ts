import {session} from '../../../utils/carbonio'
import {directoryContacts,directoryAccountAllowed,directoryPhoto} from '../../../utils/udm-directory'
import {corporateAvatarUrl,avatarImageType} from '../../../utils/avatar-policy'
import {chatUuid} from '../../../../shared/chat'
const cache=new Map<string,{until:number;data:Buffer;type:string}>()
const pending=new Map<string,Promise<{data:Buffer;type:string}>>()
export default defineEventHandler(async event=>{
  const user=session(event),id=getRouterParam(event,'id')
  setHeader(event,'Cache-Control','private, no-store')
  setHeader(event,'X-Content-Type-Options','nosniff')
  if(!chatUuid(id)||!directoryAccountAllowed(event,user.email))throw createError({statusCode:404})
  const template=useRuntimeConfig(event).avatarTemplate
  const contact=(await directoryContacts(event)).find(person=>person.directoryId===id)
  if(!contact)throw createError({statusCode:404})
  const key=id+':'+template
  const now=Date.now();for(const [key,item] of cache)if(item.until<=now)cache.delete(key)
  try{
    let item=cache.get(key)
    if(!item){
      let request=pending.get(key)
      if(!request){
        if(pending.size>=8)throw new Error('Avatar fetch limit')
        request=(async()=>{
          if(!template)return directoryPhoto(event,id!)
          const response=await fetch(corporateAvatarUrl(template,contact),{redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'image/jpeg,image/png,image/webp'}})
          if(!response.ok||!response.body||Number(response.headers.get('content-length'))>512000)throw new Error('Avatar unavailable')
          const chunks:Buffer[]=[];let size=0
          for await(const bytes of response.body as any){size+=bytes.length;if(size>512000){await response.body.cancel().catch(()=>{});throw new Error('Avatar too large')}chunks.push(Buffer.from(bytes))}
          const data=Buffer.concat(chunks),type=avatarImageType(data)
          if(!type)throw new Error('Unsupported avatar')
          return {data,type}
        })();pending.set(key,request)
      }
      let result
      try{result=await request}finally{pending.delete(key)}
      if(cache.size>=150)cache.delete(cache.keys().next().value!)
      item={...result,until:now+300000};cache.set(key,item)
    }
    setHeader(event,'Content-Type',item.type)
    return item.data
  }catch{throw createError({statusCode:404,statusMessage:'Foto indisponivel'})}
})
