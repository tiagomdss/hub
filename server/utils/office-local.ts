import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createError,getRequestURL,setHeader,type H3Event} from 'h3'
import {session} from './carbonio'
import {fileAccountAllowed} from '../../shared/files'
import {localOfficeAddress} from '../../shared/office-local'
export function officeLocalUser(event:H3Event){
  const user=session(event)
  if(!localOfficeAddress(getRequestURL(event).hostname,useRuntimeConfig(event).pilot.publicOrigin)||!fileAccountAllowed(user.email))throw createError({statusCode:403,statusMessage:'Office disponível apenas no desenvolvimento local.'})
  setHeader(event,'Cache-Control','no-store');return {...user,email:user.email.toLowerCase()}
}
export async function officeLocalBridge(event:H3Event,path:'status'|'session',body?:Record<string,string>){
  officeLocalUser(event)
  let key:string|undefined
  try{key=(await readFile(resolve('.data/office-local/compose.env'),'utf8')).match(/^BRIDGE_API_KEY=(.+)$/m)?.[1]?.trim()}catch{}
  if(!key)throw createError({statusCode:503,statusMessage:'Execute a configuração do Office local primeiro.'})
  try{return await $fetch('http://127.0.0.1:8782/internal/'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+key},body,retry:0,timeout:40000})}
  catch(e:any){throw createError({statusCode:[400,403,409,429].includes(e.statusCode)?e.statusCode:503,statusMessage:e?.data?.error||'Os editores locais ainda não estão disponíveis. Verifique o Docker local.'})}
}
