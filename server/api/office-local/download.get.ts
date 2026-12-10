import {getQuery,setHeader,createError} from 'h3'
import {officeLocalUser} from '../../utils/office-local'
import {localLibrary,localLibraryError} from '../../utils/office-local-request'
export default defineEventHandler(async event=>{
  const user=officeLocalUser(event),{id,version}=getQuery(event)
  if(typeof id!=='string'||version!==undefined&&typeof version!=='string')throw createError({statusCode:400,statusMessage:'Identificador inválido.'})
  try{const result=await localLibrary.download(id,user.email,version as string|undefined);setHeader(event,'Content-Type','application/octet-stream');setHeader(event,'X-Content-Type-Options','nosniff');setHeader(event,'Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(result.name).replace(/[!'()*]/g,char=>'%'+char.charCodeAt(0).toString(16).toUpperCase()));return result.bytes}catch(error){localLibraryError(error)}
})
