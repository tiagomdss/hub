import {requireFileRole} from './files-permissions'
import {createHash} from 'node:crypto'
import {createError,getHeader,type H3Event} from 'h3'
import type {RowDataPacket} from 'mysql2/promise'
import {checkOrigin} from './carbonio'
import {filesIdentity,fileAudit} from './files-storage'
import {hubDatabase} from './hub-database'
import {createFilesWriter} from './files-writer'
import {filesSmbRoot} from './files-root'
import {filesTestShare,type FileAction} from '../../shared/files'
export const filesWriter=createFilesWriter(filesSmbRoot)
export async function boundedFilesBody(event:H3Event,limit:number){
  filesIdentity(event);checkOrigin(event)
  const declared=Number(getHeader(event,'content-length')||0)
  if(!Number.isSafeInteger(declared)||declared<0||declared>limit)throw createError({statusCode:413,statusMessage:'Arquivo ou conteúdo acima do limite permitido.'})
  const chunks:Buffer[]=[];let size=0
  for await(const chunk of event.node.req){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=bytes.length;if(size>limit)throw createError({statusCode:413,statusMessage:'Conteúdo acima do limite permitido.'});chunks.push(bytes)}
  return Buffer.concat(chunks)
}
export async function mutateFiles(event:H3Event,requestId:unknown,action:FileAction,path:string,fingerprint:string,task:()=>Promise<unknown>){
  const actor=filesIdentity(event);checkOrigin(event)
  await requireFileRole(event,path,'write')
  if(typeof requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))throw createError({statusCode:400,statusMessage:'Identificador da ação inválido.'})
  const db=hubDatabase(event),intent=createHash('sha256').update(JSON.stringify([actor,action,path,fingerprint])).digest('hex')
  try{await db.execute('INSERT INTO hub_file_operations (id,actor,intent,state) VALUES (?,?,?,?)',[requestId,actor,intent,'pending'])}
  catch(e:any){
    if(e.code!=='ER_DUP_ENTRY')throw createError({statusCode:503,statusMessage:'Não foi possível registrar a ação. Nada foi alterado.'})
    const [rows]=await db.execute<RowDataPacket[]>('SELECT actor,intent,state,result FROM hub_file_operations WHERE id=?',[requestId])
    const row=rows[0]
    if(row?.actor===actor&&row.intent===intent&&row.state==='done')return typeof row.result==='string'?JSON.parse(row.result):row.result
    throw createError({statusCode:409,statusMessage:'Esta solicitação já foi recebida. Atualize os arquivos e confira o histórico antes de repetir.'})
  }
  try{
    const result=await task()
    const actualPath=result&&typeof result==='object'&&'path' in result&&typeof result.path==='string'?result.path:path
    await fileAudit(event,actor,action,actualPath,'allowed')
    await db.execute('UPDATE hub_file_operations SET state=?,result=? WHERE id=?',['done',JSON.stringify(result),requestId])
    return result
  }catch(e:any){
    await db.execute('UPDATE hub_file_operations SET state=? WHERE id=?',['uncertain',requestId]).catch(()=>{})
    await fileAudit(event,actor,action,path,e.code==='EACCES'?'denied':'failed').catch(()=>{})
    const messages:Record<string,string>={EEXIST:'Já existe um item com esse nome. Nenhum item foi sobrescrito.',ESTALE:'Este arquivo foi alterado. Reabra o editor para carregar a versão atual.',EBUSY:'Outra alteração está em andamento. Atualize a pasta antes de tentar novamente.',ENOTSUP:'A edição aceita arquivos de texto UTF-8 de até 1 MB.',EFBIG:'Arquivo acima do limite permitido.',EACCES:'Sua conexão SMB não permite esta alteração.',ENOENT:'O item não está mais disponível. Atualize a pasta.'}
    throw createError({statusCode:['EEXIST','ESTALE','EBUSY'].includes(e.code)?409:e.code==='EFBIG'?413:e.code==='EACCES'?403:422,statusMessage:messages[e.code]||'A alteração não foi confirmada. Confira a pasta e o histórico antes de repetir.'})
  }
}
