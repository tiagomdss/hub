import {createHash} from 'node:crypto'
import {createError,type H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {session} from './carbonio'
import {directoryContacts} from './udm-directory'
import {hubDatabase} from './hub-database'
import {effectiveFileRole,roleLevel,type FileGrant,type FileRole} from '../../shared/files-permissions'
import {filesTestAccount} from '../../shared/files'
export const filePathKey=(path:string)=>createHash('sha256').update(path.toLowerCase()).digest('hex')
export async function filePrincipal(event:H3Event){
  const email=session(event).email.toLowerCase(),contacts=await directoryContacts(event)
  const matches=contacts.filter(contact=>contact.email===email)
  if(matches.length!==1)throw createError({statusCode:403,statusMessage:'Sua identidade ativa não foi confirmada no UDM.'})
  return matches[0]!
}
export async function fileRole(event:H3Event,path:string){
  const principal=await filePrincipal(event),db=hubDatabase(event)
  // Bootstrap only the owner of the isolated local share. No generic admin bypass.
  if(principal.email===filesTestAccount){
    await db.execute('INSERT IGNORE INTO hub_file_grants (path_key,path,principal,role,changed_by) VALUES (?,?,?,?,?)',[filePathKey(''),'',principal.directoryId,'manage',principal.directoryId])
  }
  const [rows]=await db.execute<RowDataPacket[]>('SELECT path,principal,role FROM hub_file_grants WHERE principal=?',[principal.directoryId])
  const role=effectiveFileRole(rows as FileGrant[],principal.directoryId,path)
  return {principal,role,read:roleLevel(role)>=1,write:roleLevel(role)>=2,manage:role==='manage'}
}
export async function requireFileRole(event:H3Event,path:string,required:FileRole){
  const access=await fileRole(event,path)
  if(roleLevel(access.role)<roleLevel(required))throw createError({statusCode:403,statusMessage:'Sua permissão nesta pasta não permite esta ação.'})
  return access
}
