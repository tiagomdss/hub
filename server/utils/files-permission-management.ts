import {createError,type H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {filesIdentity} from './files-storage'
import {filePathKey,requireFileRole} from './files-permissions'
import {createFilesReader} from './files-reader'
import {filesSmbRoot} from './files-root'
import {filesTestShare,filesTestAccount} from '../../shared/files'
import {stat} from 'node:fs/promises'
const reader=createFilesReader(filesSmbRoot)
export async function managedFileFolder(event:H3Event,path:string){
  filesIdentity(event)
  const access=await requireFileRole(event,path,'manage')
  const item=await stat((await reader.target(path)).full)
  if(!item.isDirectory()&&!item.isFile())throw createError({statusCode:400,statusMessage:'Escolha uma pasta ou arquivo para gerenciar o acesso.'})
  return access
}
export const transportBound=(email:string)=>email.toLowerCase()===filesTestAccount
export async function grantsVersion(connection:{execute:Function}){
  const [rows]=await connection.execute('SELECT COALESCE(MAX(id),0) AS version FROM hub_file_grant_audit') as [RowDataPacket[],unknown]
  return String(rows[0]!.version)
}
