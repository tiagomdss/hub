import {createError} from 'h3'
import {boundedFilesBody} from '../../utils/files-mutations'
import {filesIdentity,filesReader,fileAudit} from '../../utils/files-storage'
import {requireFileRole} from '../../utils/files-permissions'
import {fileRelativePath} from '../../../shared/files'
import {changeSmbNotes} from '../../utils/files-smb-notes'
export default defineEventHandler(async event=>{
  const actor=filesIdentity(event);let data:any,path:string
  try{data=JSON.parse((await boundedFilesBody(event,10000)).toString());path=fileRelativePath(data.path);if(!path)throw Error()}catch(error:any){if(error.statusCode)throw error;throw createError({statusCode:400,statusMessage:'Solicitação inválida.'})}
  await requireFileRole(event,path,'read');await filesReader.target(path)
  try{const result=await changeSmbNotes(path,actor,data.action,data);await fileAudit(event,actor,data.action==='comment'?'comment':'favorite',path,'allowed');return result}catch{throw createError({statusCode:400,statusMessage:'Não foi possível registrar esta ação.'})}
})
