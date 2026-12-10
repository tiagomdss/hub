import {request} from 'node:https'
import {rootCertificates} from 'node:tls'
import {readFile} from 'node:fs/promises'
import {createError,type H3Event} from 'h3'
import {checkedDirectoryUrl,directoryContact,directoryPageObjects} from './directory-model.ts'
import {avatarImageType} from './avatar-policy.ts'
import {corporateDirectoryAllowed} from '../../shared/directory-access.ts'

export async function directoryPhoto(event:H3Event,id:string){
  if(!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))throw new Error('Invalid identity')
  const config=useRuntimeConfig(event).udm
  const base=new URL(config.url)
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw new Error('Invalid directory')
  if(!base.pathname.endsWith('/'))base.pathname+='/'
  const query=new URLSearchParams({filter:'(entryUUID='+id+')',...(config.position?{position:config.position}:{})})
  for(const field of ['jpegPhoto','disabled','username','mailPrimaryAddress','e-mail'])query.append('properties',field)
  const url=checkedDirectoryUrl(base,'users/user/?'+query)
  const ca=config.caFile?[...rootCertificates,await readFile(config.caFile,'utf8')]:undefined
  const page=await new Promise<any>((resolve,reject)=>{
    const req=request(url,{ca,rejectUnauthorized:true,headers:{Accept:'application/json',Authorization:'Basic '+Buffer.from(config.username+':'+config.password).toString('base64')}},response=>{
      const chunks:Buffer[]=[];let size=0
      response.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>1000000){req.destroy(new Error('Photo too large'));return}chunks.push(chunk)})
      response.on('error',reject)
      response.on('end',()=>{if(response.statusCode!==200)return reject(new Error('Photo unavailable'));try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{reject(new Error('Invalid photo response'))}})
    })
    const timer=setTimeout(()=>req.destroy(new Error('Photo timeout')),5000)
    req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end()
  })
  return directoryPhotoData(page,id)
}

export function directoryPhotoData(page:any,id:string){
  const matches=directoryPageObjects(page).filter(object=>directoryContact(object)?.directoryId===id.toLowerCase())
  if(matches.length!==1)throw new Error('Photo unavailable')
  const raw=matches[0].properties.jpegPhoto
  if(typeof raw!=='string'||raw.length>700000||!raw||!/^[A-Za-z0-9+/=\r\n]+$/.test(raw))throw new Error('Invalid photo')
  const data=Buffer.from(raw.replace(/[\r\n]/g,''),'base64'),type=avatarImageType(data)
  if(!type||data.length>512000)throw new Error('Invalid photo')
  return {data,type}
}
type Contact=NonNullable<ReturnType<typeof directoryContact>>
let cache:{key:string;until:number;contacts:Contact[]}|undefined
let pending:Promise<Contact[]>|undefined
export function directoryConfigured(event:H3Event){const config=useRuntimeConfig(event).udm;return !!(config.url&&config.username&&config.password)}
export function directoryAccountAllowed(event:H3Event,email:string){return corporateDirectoryAllowed(email,useRuntimeConfig(event).udm.allowedDomains)}
export async function directoryContacts(event:H3Event,fresh=false):Promise<Contact[]>{
  const config=useRuntimeConfig(event).udm
  if(!directoryConfigured(event))throw createError({statusCode:503,statusMessage:'A conexão UDM do ID NTL ainda não foi configurada no Hub'})
  const base=new URL(config.url);if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw createError({statusCode:503,statusMessage:'Configuração UDM inválida'})
  if(!base.pathname.endsWith('/'))base.pathname+='/'
  const key=base.href+'|'+config.username+'|'+config.position
  if(!fresh&&cache?.key===key&&cache.until>Date.now())return cache.contacts
  if(pending)return pending
  pending=(async()=>{
    const ca=config.caFile?[...rootCertificates,await readFile(config.caFile,'utf8')]:undefined
    const get=async(link:string):Promise<any>=>{
      const url=checkedDirectoryUrl(base,link)
      return new Promise((resolve,reject)=>{
        const req=request(url,{method:'GET',ca,rejectUnauthorized:true,headers:{Accept:'application/json',Authorization:'Basic '+Buffer.from(config.username+':'+config.password).toString('base64')}},response=>{
          const chunks:Buffer[]=[];let bytes=0
          response.on('data',(chunk:Buffer)=>{bytes+=chunk.length;if(bytes>4000000){req.destroy(new Error('Resposta excessiva'));return}chunks.push(chunk)})
          response.on('error',reject)
          response.on('end',()=>{if(response.statusCode!==200){reject(Object.assign(new Error('Consulta recusada'),{code:'UDM_HTTP_'+response.statusCode}));return}try{resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch{reject(new Error('Resposta inválida'))}})
        })
        const deadline=setTimeout(()=>req.destroy(new Error('Tempo excedido')),15000)
        req.on('close',()=>clearTimeout(deadline));req.on('error',reject);req.end()
      })
    }
    const query=new URLSearchParams({filter:'(objectClass=*)',...(config.position?{position:config.position}:{})})
    for(const field of ['username','displayName','firstname','lastname','mailPrimaryAddress','e-mail','phone','mobileTelephoneNumber','organisation','departmentNumber','title','disabled'])query.append('properties',field)
    let link='users/user/?'+query,pages=0
    const seen=new Set<string>(),contacts:Contact[]=[]
    while(link){
      const url=checkedDirectoryUrl(base,link).href
      if(seen.has(url)||++pages>30)throw new Error('Paginação incompleta')
      seen.add(url);const page=await get(link),objects=directoryPageObjects(page)
      if(!Array.isArray(objects)||objects.length>3000)throw new Error('Coleção inválida')
      contacts.push(...objects.map(directoryContact).filter((value:Contact|null):value is Contact=>!!value))
      if(contacts.length>3000)throw new Error('Diretório excessivo')
      const next=page._links?.next;link=(Array.isArray(next)?next[0]?.href:next?.href)||''
    }
    const unique=[...new Map(contacts.map(contact=>[contact.directoryId,contact])).values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'))
    cache={key,until:Date.now()+60000,contacts:unique};return unique
  })()
  try{return await pending}catch(e:any){if(process.env.HUB_UDM_DIAGNOSTIC==='1')console.error(JSON.stringify({diagnostic:'udm-read',name:e?.name,code:e?.code,frames:String(e?.stack||'').split('\n').filter((line:string)=>/^\s+at /.test(line)).slice(0,3)}));const known=['Coleção UDM inválida','Link fora do diretório autorizado','Paginação incompleta','Coleção inválida','Diretório excessivo','Resposta inválida','Resposta excessiva','Tempo excedido'];const reason=known.includes(e?.message)?e.message:/^(?:UDM_HTTP_\d{3}|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND)$/.test(e?.code||'')?e.code:'UDM_CONNECTION_ERROR';throw createError({statusCode:503,statusMessage:'Não foi possível consultar os contatos no UDM. Verifique conexão, certificado e permissões.',data:{reason}})}finally{pending=undefined}
}
