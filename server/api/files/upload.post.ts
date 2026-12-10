import {createHash} from 'node:crypto'
import {createError,getHeader} from 'h3'
import {filesPath} from '../../utils/files-storage'
import {boundedFilesBody,mutateFiles,filesWriter} from '../../utils/files-mutations'
export default defineEventHandler(async event=>{
  const bytes=await boundedFilesBody(event,25_000_000),path=filesPath(event)
  if(!path)throw createError({statusCode:400,statusMessage:'Informe o nome do arquivo.'})
  return mutateFiles(event,getHeader(event,'x-file-operation-id'),'upload',path,createHash('sha256').update(bytes).digest('hex'),()=>filesWriter.create(path,bytes))
})
