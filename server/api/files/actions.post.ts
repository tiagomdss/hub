import {requireFileRole} from '../../utils/files-permissions'
import {hubDatabase} from '../../utils/hub-database'
import {createError} from 'h3'
import {boundedFilesBody,mutateFiles,filesWriter} from '../../utils/files-mutations'
import {filesIdentity} from '../../utils/files-storage'
import {fileRelativePath,editableFile,fileAdministrator,type FileAction} from '../../../shared/files'
export default defineEventHandler(async event=>{
  let body:any
  try{body=JSON.parse((await boundedFilesBody(event,2_000_000)).toString('utf8'))}catch(e:any){if(e.statusCode)throw e;throw createError({statusCode:400,statusMessage:'Solicitação inválida.'})}
  if(!body||body.confirmed!==true||!['rename','move','create_folder','create_file','edit','trash','restore','restore_version','purge'].includes(body.action))throw createError({statusCode:400,statusMessage:'Confirme a ação para continuar.'})
  let path:string
  try{path=fileRelativePath(body.path)}catch{throw createError({statusCode:400,statusMessage:'Nome ou caminho inválido.'})}
  let destination=''
  if(body.action==='move'){try{if(typeof body.destination!=='string')throw new Error();destination=fileRelativePath(body.destination)}catch{throw createError({statusCode:400,statusMessage:'Pasta de destino inválida.'})}}
  let newName=''
  if(body.action==='rename'){try{newName=fileRelativePath(body.newName);if(!newName||newName.includes('/'))throw new Error()}catch{throw createError({statusCode:400,statusMessage:'Nome inválido.'})}}
  const actor=filesIdentity(event),action=body.action as FileAction
  if(action==='purge'&&!fileAdministrator(actor))throw createError({statusCode:403,statusMessage:'Somente administradores podem excluir definitivamente.'})
  if(['create_file','edit'].includes(action)&&(typeof body.content!=='string'||Buffer.byteLength(body.content)>1_000_000||body.content.includes('\0')||!editableFile(path)))throw createError({statusCode:400,statusMessage:'Use um arquivo de texto UTF-8 de até 1 MB (.txt, .md, .csv, .json, .log, .yaml, .ini ou .xml).'})
  if(['edit','restore_version'].includes(action)&&(typeof body.version!=='string'||!/^[a-f0-9]{64}$/.test(body.version)))throw createError({statusCode:400,statusMessage:'Reabra o arquivo antes de editar.'})
  if(['restore','restore_version','purge'].includes(action)&&(typeof body.id!=='string'||body.id.length>40))throw createError({statusCode:400,statusMessage:'Item de restauração inválido.'})
  if(action==='move')await requireFileRole(event,destination,'write')
  if(['restore','restore_version','purge'].includes(action)){
    const actual=await filesWriter.preservedPath(body.id)
    if(actual!==path)throw createError({statusCode:403,statusMessage:'O item preservado não corresponde ao caminho informado.'})
    await requireFileRole(event,actual,'write')
  }
  if(action==='rename'||action==='move'){
    const prefix=path.toLowerCase()+'/'
    const [grants]=await hubDatabase(event).execute('SELECT path FROM hub_file_grants')
    if((grants as {path:string}[]).some(grant=>grant.path.toLowerCase()===path.toLowerCase()||grant.path.toLowerCase().startsWith(prefix)))throw createError({statusCode:409,statusMessage:'Este item possui permissões próprias. Mover ou renomear exige migrar essas permissões e está bloqueado por segurança.'})
  }
  return mutateFiles(event,body.requestId,action,path,JSON.stringify([body.content,body.version,body.id,destination,newName]),async()=>{
    switch(action){
      case 'rename':return filesWriter.renameItem(path,newName)
      case 'move':return filesWriter.move(path,destination)
      case 'create_folder':return filesWriter.create(path,undefined)
      case 'create_file':return filesWriter.create(path,Buffer.from(body.content,'utf8'))
      case 'edit':return filesWriter.edit(path,body.content,body.version,actor)
      case 'trash':return filesWriter.trash(path,actor)
      case 'purge':return filesWriter.purge(body.id,actor)
      case 'restore':return filesWriter.restore(body.id)
      case 'restore_version':return filesWriter.restoreVersion(body.id,body.version,actor)
    }
  })
})
