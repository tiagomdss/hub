import {createError,getQuery,getRequestURL,setHeader,type H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {session} from './carbonio'
import {hubDatabase} from './hub-database'
import {filesTestAccount,fileAccountAllowed,fileRelativePath,filesTestShare,type FileAuditEntry} from '../../shared/files'
import {requireFileRole} from './files-permissions'
import {createFilesReader} from './files-reader'
import {filesSmbRoot} from './files-root'

export const filesReader=createFilesReader(filesSmbRoot)
const reader=filesReader
let working=0
export function filesIdentity(event:H3Event){
  const user=session(event),config=useRuntimeConfig(event),hostname=getRequestURL(event).hostname
  if(process.platform!=='win32'||config.pilot.publicOrigin||!['localhost','127.0.0.1','[::1]'].includes(hostname))throw createError({statusCode:503,statusMessage:'A conexão de arquivos está disponível nesta instalação local do Windows.'})
  if(!fileAccountAllowed(user.email))throw createError({statusCode:403,statusMessage:'Sua conta não possui acesso a este espaço de arquivos.'})
  if(user.email.toLowerCase()!==filesTestAccount)throw createError({statusCode:403,statusMessage:'O acesso SMB individual desta conta ainda não está vinculado. A sessão Windows de outra pessoa não será utilizada.'})
  if(!event.node.res.headersSent){setHeader(event,'Cache-Control','private, no-store');setHeader(event,'X-Content-Type-Options','nosniff')}
  return user.email.toLowerCase()
}
export function filesPath(event:H3Event){try{return fileRelativePath(getQuery(event).path)}catch{throw createError({statusCode:400,statusMessage:'Caminho de arquivo inválido.'})}}
export async function fileAudit(event:H3Event,actor:string,action:FileAuditEntry['action'],path:string,result:FileAuditEntry['result']){
  try{await hubDatabase(event).execute('INSERT INTO hub_file_audit (actor,action,path,result) VALUES (?,?,?,?)',[actor,action,path,result])}
  catch{throw createError({statusCode:503,statusMessage:'Não foi possível registrar o acesso. Tente novamente.'})}
}
export async function filesOperation<T>(event:H3Event,action:FileAuditEntry['action'],operation:(path:string)=>Promise<T>){
  const actor=filesIdentity(event),path=filesPath(event)
  await requireFileRole(event,path,'read')
  if(working>=4)throw createError({statusCode:429,statusMessage:'Há consultas de arquivos em andamento. Tente novamente.'})
  working++
  try{
    let result:T
    try{result=await operation(path)}catch(error:any){
      const denied=['EACCES','EPERM'].includes(error?.code)
      await fileAudit(event,actor,action,path,denied?'denied':'failed')
      throw createError({statusCode:denied?403:error?.code==='EFBIG'?413:503,statusMessage:denied?'A conexão SMB não permite acessar este item.':error?.code==='EFBIG'?'O limite de download é de 25 MB.':'Não foi possível acessar o storage. Confirme que esta pasta está acessível no Explorador de Arquivos deste computador.'})
    }
    await fileAudit(event,actor,action,path,'allowed')
    return result
  }finally{working--}
}
export const listStorage=(event:H3Event)=>filesOperation(event,'list',reader.list)
export const downloadStorage=(event:H3Event)=>filesOperation(event,'download_requested',reader.download)
export async function fileHistory(event:H3Event){
  filesIdentity(event)
  const [rows]=await hubDatabase(event).execute<RowDataPacket[]>('SELECT id,actor,action,path,result,created_at FROM hub_file_audit ORDER BY id DESC LIMIT 100')
  return rows.map(row=>({id:String(row.id),actor:row.actor,action:row.action,path:row.path,result:row.result,created:new Date(row.created_at).toISOString()})) as FileAuditEntry[]
}
