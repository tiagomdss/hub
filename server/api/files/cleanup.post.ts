import {createError} from 'h3'
import {randomUUID} from 'node:crypto'
import {boundedFilesBody,filesWriter,mutateFiles} from '../../utils/files-mutations'
import {filesIdentity} from '../../utils/files-storage'
import {fileAdministrator,trashExpires} from '../../../shared/files'
export default defineEventHandler(async event=>{
  await boundedFilesBody(event,1024)
  const actor=filesIdentity(event)
  if(!fileAdministrator(actor))throw createError({statusCode:403,statusMessage:'Somente administradores podem limpar a lixeira.'})
  let removed=0
  for(const item of await filesWriter.records('trash')){
    if(Date.now()<Date.parse(trashExpires(item.created)))continue
    await mutateFiles(event,randomUUID(),'expire',item.path,item.id,()=>filesWriter.purge(item.id,actor,true))
    removed++
  }
  return {removed}
})
