import {mkdtemp,readFile,rm,readdir} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {createSmbOfficeWorkspace} from '../server/utils/office-smb-workspace.ts'
import {createFilesWriter,fileHash} from '../server/utils/files-writer.ts'
import {createFilesReader} from '../server/utils/files-reader.ts'
const root=resolve('.data/office-local'),source=await mkdtemp(join(tmpdir(),'beta-smb-fixture-')),writer=createFilesWriter(source),reader=createFilesReader(source),workspace=createSmbOfficeWorkspace(root)
const path='fixture-'+randomUUID()+'.docx',actor='tiago.martins@ntl.com.br',original=await readFile(join(root,'documents','collabora-documento.docx'))
const key=(await readFile(join(root,'compose.env'),'utf8')).match(/^BRIDGE_API_KEY=(.+)$/m)?.[1]?.trim()
const check=(value,message)=>{if(!value)throw Error(message)}
let allowed=true,id='',timer
try{
  await writer.create(path,original)
  const lease=await workspace.prepare({path,actor,bytes:original,readOnly:false,authorize:async()=>{if(!allowed)throw Object.assign(Error('Sessão revogada'),{statusCode:403})},commit:(bytes,baseline)=>writer.editOffice(path,bytes,baseline,actor)})
  id=lease.id
  timer=setInterval(()=>{void workspace.process()},100)
  const session=await fetch('http://127.0.0.1:8782/internal/session',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({engine:'collabora',document:id,user:actor})})
  check(session.ok,'Local session failed')
  const token=new URL((await session.json()).url).pathname.split('/').pop()
  const endpoint='http://127.0.0.1:8782/wopi/files/'+id+'?access_token='+token,contents='http://127.0.0.1:8782/wopi/files/'+id+'/contents?access_token='+token
  let response=await fetch(endpoint,{method:'POST',headers:{'X-WOPI-Override':'LOCK','X-WOPI-Lock':'fixture-lock'}});check(response.ok,'Lock failed')
  const changed=Buffer.concat([original,Buffer.from('\nsource-commit-validation')])
  response=await fetch(contents,{method:'POST',headers:{'X-WOPI-Lock':'fixture-lock'},body:changed});check(response.ok,'Versioned source commit failed '+response.status)
  check((await reader.download(path)).bytes.equals(changed),'Source bytes mismatch')
  check((await readFile(join(root,'documents',id))).equals(changed),'Editor cache mismatch')
  check((await writer.records('version',path)).length===1,'Previous source version missing')
  allowed=false
  const denied=Buffer.concat([original,Buffer.from('\nrevoked-change')])
  response=await fetch(contents,{method:'POST',headers:{'X-WOPI-Lock':'fixture-lock'},body:denied});check(response.status===403,'Revoked session was not blocked')
  check((await reader.download(path)).bytes.equals(changed),'Revoked write changed the source')
  check((await readFile(join(root,'documents','.smb-recovery',id+'.bin'))).equals(denied),'Recovery payload missing')
  console.log(JSON.stringify({queueToSource:'passed',versionedSourceSave:'passed',sourceAcknowledgement:'passed',revocation:'passed',localRecovery:'passed',corporateFilesModified:false}))
}finally{
  if(timer)clearInterval(timer)
  if(id)for(const path of [join(root,'documents',id),join(root,'catalog',id+'.json'),join(root,'documents','.smb-recovery',id+'.bin')]){if(relative(root,path).startsWith('..'))throw Error('Unsafe cleanup');await rm(path,{force:true})}
  const target=resolve(source);if(!target.startsWith(resolve(tmpdir())+String.fromCharCode(92))&&!target.startsWith(resolve(tmpdir())+'/'))throw Error('Unsafe fixture cleanup')
  await rm(target,{recursive:true,force:true})
}
