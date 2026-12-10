import {createError,getHeader,type H3Event} from 'h3'
import {resolve} from 'node:path'
import {officeLocalUser} from './office-local'
import {checkOrigin} from './carbonio'
import {createLocalOfficeLibrary} from './office-local-library'
export const localLibrary=createLocalOfficeLibrary(resolve('.data/office-local'))
export async function localLibraryBody(event:H3Event){
  officeLocalUser(event);checkOrigin(event)
  const length=Number(getHeader(event,'content-length')||0)
  if(!Number.isSafeInteger(length)||length<0||length>10000)throw createError({statusCode:413,statusMessage:'Solicitação acima do limite.'})
  let size=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const bytes=Buffer.from(chunk);size+=bytes.length;if(size>10000)throw createError({statusCode:413,statusMessage:'Solicitação acima do limite.'});chunks.push(bytes)}
  try{const value=JSON.parse(Buffer.concat(chunks).toString());if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value as Record<string,unknown>}catch{throw createError({statusCode:400,statusMessage:'Solicitação inválida.'})}
}
export function localLibraryError(error:any):never{throw createError({statusCode:error.statusCode||503,statusMessage:error.statusCode?error.message:'Não foi possível concluir a ação local. Nenhum servidor foi acessado.'})}
