import {resolve} from 'node:path'
import {access,constants} from 'node:fs/promises'
import {createError,type H3Event} from 'h3'
import {filesIdentity,filesReader,fileAudit} from './files-storage'
import {filesWriter,mutateFiles} from './files-mutations'
import {requireFileRole} from './files-permissions'
import {session} from './carbonio'
import {officeLocalBridge} from './office-local'
import {createSmbOfficeWorkspace} from './office-smb-workspace'
export const smbOfficeWorkspace=createSmbOfficeWorkspace(resolve('.data/office-local'))
export async function openSmbOffice(event:H3Event,path:string){
  const actor=filesIdentity(event),identity=session(event),permission=await requireFileRole(event,path,'read')
  const document=await filesReader.download(path),target=await filesReader.target(path)
  let readOnly=!permission.write
  if(!readOnly){try{await access(target.full,constants.W_OK)}catch{readOnly=true}}
  const lease=await smbOfficeWorkspace.prepare({path,actor,bytes:document.bytes,readOnly,
    authorize:async()=>{if(session(event)!==identity)throw createError({statusCode:403,statusMessage:'Sessão encerrada.'});await requireFileRole(event,path,'write')},
    commit:async(bytes,baseline,id)=>mutateFiles(event,id,'edit',path,baseline,()=>filesWriter.editOffice(path,bytes,baseline,actor))
  })
  await fileAudit(event,actor,'download_requested',path,'allowed')
  return officeLocalBridge(event,'session',{engine:'collabora',document:lease.id,title:lease.name,user:actor})
}
