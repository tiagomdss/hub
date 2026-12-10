import {getQuery,createError} from 'h3'
import {lstat} from 'node:fs/promises'
import {join} from 'node:path'
import {filesIdentity,filesReader,fileHistory} from '../../utils/files-storage'
import {filesWriter} from '../../utils/files-mutations'
import {requireFileRole} from '../../utils/files-permissions'
import {fileRelativePath,fileActionLabels} from '../../../shared/files'
import {filesSmbRoot} from '../../utils/files-root'
import {smbNotes} from '../../utils/files-smb-notes'
export default defineEventHandler(async event=>{
  const actor=filesIdentity(event);let path:string
  try{path=fileRelativePath(getQuery(event).path);if(!path)throw Error()}catch{throw createError({statusCode:400,statusMessage:'Escolha um arquivo ou pasta.'})}
  const permission=await requireFileRole(event,path,'read'),target=await filesReader.target(path),stat=await lstat(target.full),notes=await smbNotes(path)
  let versions:Awaited<ReturnType<typeof filesWriter.records>>=[]
  try{await lstat(join(filesSmbRoot,'.beta-internal'));versions=await filesWriter.records('version',path)}catch(error:any){if(error.code!=='ENOENT')throw error}
  const history=await fileHistory(event)
  return {id:'smb:'+path,name:path.split('/').pop(),path,origin:'smb',kind:stat.isDirectory()?'folder':'file',owner:'company',role:permission.write?'write':'read',grants:[],comments:notes.comments,activity:history.filter(item=>item.path===path).map(item=>({id:item.id,actor:item.actor,created:item.created,text:(fileActionLabels[item.action]||item.action)+(item.result==='allowed'?'':' · '+item.result)})),versions:versions.map(item=>({id:item.id,created:item.created,size:item.size??0}))}
})
