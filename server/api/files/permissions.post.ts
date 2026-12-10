import {createError} from 'h3'
import {boundedFilesBody} from '../../utils/files-mutations'
import {managedFileFolder,grantsVersion} from '../../utils/files-permission-management'
import {directoryContacts} from '../../utils/udm-directory'
import {hubDatabase} from '../../utils/hub-database'
import {filePathKey,requireFileRole} from '../../utils/files-permissions'
import {fileRelativePath,filesTestAccount} from '../../../shared/files'
import {mayDelegate,type FileRole} from '../../../shared/files-permissions'
import type {RowDataPacket} from 'mysql2/promise'
export default defineEventHandler(async event=>{
  let body:any,path:string
  try{body=JSON.parse((await boundedFilesBody(event,4096)).toString());path=fileRelativePath(body.path)}catch(e:any){if(e.statusCode)throw e;throw createError({statusCode:400,statusMessage:'Solicitação inválida.'})}
  if(body.confirmed!==true||typeof body.version!=='string'||typeof body.principal!=='string'||!['read','write','manage',null].includes(body.role))throw createError({statusCode:400,statusMessage:'Confirme a pessoa e a permissão.'})
  const {principal:actor}=await managedFileFolder(event,path)
  const matches=(await directoryContacts(event)).filter(user=>user.directoryId===body.principal)
  if(matches.length!==1)throw createError({statusCode:400,statusMessage:'Pessoa ativa não encontrada no UDM.'})
  const target=matches[0]!
  if(target.email===filesTestAccount)throw createError({statusCode:403,statusMessage:'O proprietário da conexão local não pode ser alterado por esta tela.'})
  const connection=await hubDatabase(event).getConnection();let locked=false
  try{
    const [locks]=await connection.execute<RowDataPacket[]>('SELECT GET_LOCK(?,5) AS locked',['beta-file-permissions']);locked=locks[0]?.locked===1
    if(!locked)throw createError({statusCode:409,statusMessage:'Outra alteração de acesso está em andamento.'})
    const access=await requireFileRole(event,path,'manage')
    if(body.role!==null&&!mayDelegate(access.role,body.role as FileRole))throw createError({statusCode:403,statusMessage:'Você não pode conceder esta permissão.'})
    if(await grantsVersion(connection)!==body.version)throw createError({statusCode:409,statusMessage:'As permissões mudaram. Atualize antes de salvar novamente.'})
    await connection.beginTransaction()
    const key=filePathKey(path)
    const [before]=await connection.execute<RowDataPacket[]>('SELECT role FROM hub_file_grants WHERE path_key=? AND principal=? FOR UPDATE',[key,target.directoryId])
    if(body.role===null)await connection.execute('DELETE FROM hub_file_grants WHERE path_key=? AND principal=?',[key,target.directoryId])
    else await connection.execute('INSERT INTO hub_file_grants (path_key,path,principal,role,changed_by) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role=VALUES(role),changed_by=VALUES(changed_by),revision=revision+1',[key,path,target.directoryId,body.role,actor.directoryId])
    await connection.execute('INSERT INTO hub_file_grant_audit (actor,actor_email,target,target_email,path,previous_role,next_role) VALUES (?,?,?,?,?,?,?)',[actor.directoryId,actor.email,target.directoryId,target.email,path,before[0]?.role??null,body.role])
    await connection.execute('INSERT INTO hub_file_audit (actor,action,path,result) VALUES (?,?,?,?)',[actor.email,'permission',path,'allowed'])
    await connection.commit()
    return {saved:true}
  }catch(error){await connection.rollback();throw error}
  finally{if(locked)await connection.execute('SELECT RELEASE_LOCK(?)',['beta-file-permissions']).catch(()=>{});connection.release()}
})
