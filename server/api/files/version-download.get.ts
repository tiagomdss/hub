import {getQuery,createError,setHeader} from 'h3'
import {filesOperation} from '../../utils/files-storage'
import {filesWriter} from '../../utils/files-mutations'
export default defineEventHandler(async event=>{
  const id=getQuery(event).id
  if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))throw createError({statusCode:400,statusMessage:'Versão inválida.'})
  const file=await filesOperation(event,'download_requested',path=>filesWriter.downloadVersion(id,path))
  setHeader(event,'Content-Type','application/octet-stream')
  setHeader(event,'Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()*]/g,char=>'%'+char.charCodeAt(0).toString(16)))
  setHeader(event,'Content-Length',file.bytes.length)
  setHeader(event,'Content-Security-Policy',"default-src 'none'; sandbox")
  return file.bytes
})
