import {filesPath} from '../../utils/files-storage'
import {managedFileFolder,grantsVersion,transportBound} from '../../utils/files-permission-management'
import {directoryContacts} from '../../utils/udm-directory'
import {hubDatabase} from '../../utils/hub-database'
import {permissionAncestors} from '../../../shared/files-permissions'
import {filePathKey} from '../../utils/files-permissions'
import type {RowDataPacket} from 'mysql2/promise'
export default defineEventHandler(async event=>{
  const path=filesPath(event),access=await managedFileFolder(event,path),db=hubDatabase(event)
  const users=(await directoryContacts(event)).map(user=>({id:user.directoryId,name:user.name,email:user.email,transportBound:transportBound(user.email)}))
  const connection=await db.getConnection()
  try{
  await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ')
  await connection.beginTransaction()
  const version=await grantsVersion(connection)
  const [rows]=await connection.execute<RowDataPacket[]>('SELECT path,principal,role FROM hub_file_grants WHERE path_key IN ('+permissionAncestors(path).map(()=>'?').join(',')+')',permissionAncestors(path).map(filePathKey))
  const [audit]=await connection.execute<RowDataPacket[]>('SELECT actor_email,target_email,path,previous_role,next_role,created_at FROM hub_file_grant_audit WHERE path=? ORDER BY id DESC LIMIT 30',[path])
  return {path,actor:access.principal.directoryId,version,users,grants:rows.map(row=>({path:row.path,principal:row.principal,role:row.role,inherited:row.path.toLowerCase()!==path.toLowerCase()})),audit:audit.map(row=>({actor:row.actor_email,target:row.target_email,before:row.previous_role,after:row.next_role,created:new Date(row.created_at).toISOString()}))}
  }finally{await connection.rollback();connection.release()}
})
