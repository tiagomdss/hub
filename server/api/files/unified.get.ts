import {getQuery,createError} from 'h3'
import {officeLocalUser} from '../../utils/office-local'
import {localLibrary} from '../../utils/office-local-request'
import {filesIdentity,filesReader,fileAudit} from '../../utils/files-storage'
import {requireFileRole} from '../../utils/files-permissions'
import {fileRelativePath} from '../../../shared/files'
import {smbNotes,smbFavoritePaths} from '../../utils/files-smb-notes'
import {lstat} from 'node:fs/promises'
import {join} from 'node:path'
import {filesSmbRoot} from '../../utils/files-root'
import {filesWriter} from '../../utils/files-mutations'
import {trashExpires} from '../../../shared/files'
export default defineEventHandler(async event=>{
  const user=officeLocalUser(event),query=getQuery(event)
  let path:string
  try{path=fileRelativePath(query.path)}catch{throw createError({statusCode:400,statusMessage:'Pasta inválida.'})}
  const local=await localLibrary.list(user.email),documents:any[]=path?[]:local.documents.map(doc=>({...doc,origin:'local',kind:'file',path:''}))
  let companyError='',truncated=false
  if(query.company==='1'){
    try{
      const actor=filesIdentity(event),permission=await requireFileRole(event,path,'read')
      if(query.view==='trash'){
        let exists=false
        try{await lstat(join(filesSmbRoot,'.beta-internal'));exists=true}catch(error:any){if(error.code!=='ENOENT')throw error}
        if(exists)for(const item of await filesWriter.records('trash')){
          const info=await lstat(join(filesSmbRoot,'.beta-internal',item.id,'data'))
          documents.push({id:'smb-trash:'+item.id,recordId:item.id,name:item.path.split('/').pop(),path:item.path,kind:info.isDirectory()?'folder':'file',size:info.size,modified:item.created,type:item.path.split('.').pop()||'',owner:'company',role:permission.write?'write':'read',origin:'smb',favorite:false,shared:true,source:'smb',deletedAt:item.created,expires:trashExpires(item.created)})
        }
      }else if(query.view==='favorites'&&!path){
        for(const favoritePath of await smbFavoritePaths(actor)){
          try{const safe=fileRelativePath(favoritePath);await requireFileRole(event,safe,'read');const target=await filesReader.target(safe),info=await lstat(target.full);documents.push({id:'smb:'+safe,path:safe,name:safe.split('/').pop(),kind:info.isDirectory()?'folder':'file',size:info.size,modified:info.mtime.toISOString(),type:safe.split('.').pop()||'',owner:'company',role:permission.write?'write':'read',origin:'smb',favorite:true,shared:true,source:'smb'})}catch{/* A favorite never bypasses access checks or reveals removed files. */}
        }
      }else{
        const listing=await filesReader.list(path);truncated=listing.truncated
        for(const entry of listing.entries){const notes=await smbNotes(entry.path);documents.push({...entry,id:'smb:'+entry.path,type:entry.kind==='folder'?'folder':entry.name.split('.').pop()||'',owner:'company',role:permission.write?'write':'read',origin:'smb',favorite:notes.favorites.includes(actor),shared:true,source:'smb'})}
      }
      await fileAudit(event,actor,'list',path,'allowed')
    }catch(error:any){companyError=error.statusMessage||'Não foi possível carregar o SMB. Confira sua conexão Windows e o banco local.'}
  }
  return {...local,documents,path,truncated,companyError}
})
