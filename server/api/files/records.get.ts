import {getQuery,createError} from 'h3'
import {filesOperation,filesIdentity} from '../../utils/files-storage'
import {filesWriter} from '../../utils/files-mutations'
import {fileAdministrator,trashExpires,filesRetentionDays} from '../../../shared/files'
export default defineEventHandler(async event=>{
  const kind=getQuery(event).kind
  if(kind!=='trash'&&kind!=='version')throw createError({statusCode:400,statusMessage:'Consulta inválida.'})
  const actor=filesIdentity(event),canPurge=fileAdministrator(actor)
  return {canPurge,retentionDays:filesRetentionDays,records:await filesOperation(event,'list',async path=>(await filesWriter.records(kind,kind==='version'?path:undefined)).map(item=>({...item,expires:kind==='trash'?trashExpires(item.created):undefined})))}
})
