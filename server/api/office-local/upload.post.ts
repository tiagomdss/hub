import {resolve} from 'node:path'
import {createError,getHeader} from 'h3'
import {officeLocalUser} from '../../utils/office-local'
import {checkOrigin} from '../../utils/carbonio'
import {localLibrary} from '../../utils/office-local-request'

export default defineEventHandler(async event=>{
  const user=officeLocalUser(event);checkOrigin(event)
  const declared=Number(getHeader(event,'content-length')||0)
  if(!Number.isSafeInteger(declared)||declared<0||declared>25_000_000)throw createError({statusCode:413,statusMessage:'O limite é de 25 MB por arquivo.'})
  let name:string
  try{name=decodeURIComponent(getHeader(event,'x-office-name')||'')}catch{throw createError({statusCode:400,statusMessage:'Nome inválido.'})}
  let size=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const bytes=Buffer.from(chunk);size+=bytes.length;if(size>25_000_000)throw createError({statusCode:413,statusMessage:'O limite é de 25 MB por arquivo.'});chunks.push(bytes)}
  try{return await localLibrary.upload(user.email,name,Buffer.concat(chunks))}catch(e:any){throw createError({statusCode:e.statusCode||503,statusMessage:e.statusCode?e.message:'Não foi possível salvar o documento neste computador.'})}
})
