import {mkdir,open,rename,lstat,writeFile,readFile,readdir,copyFile,cp,rm,link,unlink} from 'node:fs/promises'
import {constants} from 'node:fs'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createFilesReader} from './files-reader.ts'
import {fileRelativePath,editableFile,officeFile,fileAdministrator,trashExpires} from '../../shared/files.ts'
import {windowsNetworkRoot,privateArchive,replacePreservingSecurity,movePreservingSecurity} from './windows-file-security.ts'

type RecordEntry={id:string;path:string;kind:'version'|'trash';actor:string;created:string;restored?:string;size?:number}
const failure=(code:string)=>Object.assign(new Error(code),{code})
export const fileHash=(data:Buffer)=>createHash('sha256').update(data).digest('hex')
export function createFilesWriter(root:string,now=()=>Date.now()){
  const reader=createFilesReader(root)
  let busy=false
  async function exclusive<T>(task:()=>Promise<T>){if(busy)throw failure('EBUSY');busy=true;try{return await task()}finally{busy=false}}
  async function internal(){
    const location=await reader.target(''),path=join(location.full,'.beta-internal')
    await mkdir(path,{recursive:true})
    if(!(await lstat(path)).isDirectory()||(await lstat(path)).isSymbolicLink())throw failure('EACCES')
    return path
  }
  async function destination(input:unknown){
    const path=fileRelativePath(input);if(!path)throw failure('EINVAL')
    const parts=path.split('/'),name=parts.pop()!,parent=await reader.target(parts.join('/'))
    if(!(await lstat(parent.full)).isDirectory())throw failure('ENOTDIR')
    return {path,full:join(parent.full,name)}
  }
  async function absent(path:string){try{await lstat(path)}catch(e:any){if(e.code==='ENOENT')return;throw e}throw failure('EEXIST')}
  async function record(path:string,kind:RecordEntry['kind'],actor:string){
    const id=randomUUID(),dir=join(await internal(),id)
    await mkdir(dir)
    if(windowsNetworkRoot(root))await privateArchive(root,dir)
    const metadata:RecordEntry={id,path,kind,actor,created:new Date(now()).toISOString()}
    await writeFile(join(dir,'metadata.json'),JSON.stringify(metadata),{flag:'wx'})
    return {metadata,dir,data:join(dir,'data')}
  }
  async function records(kind:RecordEntry['kind'],path?:string){
    const base=await internal(),result:RecordEntry[]=[]
    for(const entry of (await readdir(base,{withFileTypes:true})).slice(0,1000)){
      if(!entry.isDirectory()||entry.isSymbolicLink()||!uuid(entry.name))continue
      try{
        const meta=JSON.parse(await readFile(join(base,entry.name,'metadata.json'),'utf8')) as RecordEntry
        if(meta.id!==entry.name||meta.kind!==kind||meta.restored||(path!==undefined&&meta.path!==path))continue
        const stat=await lstat(join(base,entry.name,'data'))
        if(stat.isSymbolicLink()||!stat.isFile()&&!stat.isDirectory())continue
        // Read the preserved payload size, not stale or user-modified JSON metadata.
        result.push({...meta,size:stat.isFile()?stat.size:undefined})
      }catch{/* Incomplete records remain preserved but are not offered for restore. */}
    }
    return result.sort((a,b)=>b.created.localeCompare(a.created))
  }
  async function stored(id:string){
    if(!uuid(id))throw failure('EINVAL')
    const dir=join(await internal(),id),stat=await lstat(dir)
    if(!stat.isDirectory()||stat.isSymbolicLink())throw failure('EACCES')
    const data=join(dir,'data'),metaPath=join(dir,'metadata.json')
    const metadata=JSON.parse(await readFile(metaPath,'utf8')) as RecordEntry
    if(metadata.id!==id||metadata.restored||(await lstat(data)).isSymbolicLink())throw failure('EINVAL')
    fileRelativePath(metadata.path)
    return {dir,data,metaPath,metadata}
  }
  async function create(input:unknown,data:Buffer|undefined){return exclusive(async()=>{
    const dest=await destination(input)
    if(data===undefined){await mkdir(dest.full);return {path:dest.path}}
    if(data.length>25_000_000)throw failure('EFBIG')
    const file=await open(dest.full,'wx')
    try{await file.writeFile(data)}catch(error){
      await file.close()
      const saved=await record(dest.path,'trash','system:incomplete-write');await rename(dest.full,saved.data)
      throw error
    }finally{await file.close()}
    return {path:dest.path}
  })}
  async function text(input:unknown){
    const path=fileRelativePath(input)
    if(!editableFile(path))throw failure('ENOTSUP')
    const file=await reader.download(path)
    if(file.bytes.length>1_000_000||file.bytes.includes(0))throw failure('EFBIG')
    let content:string
    try{content=new TextDecoder('utf-8',{fatal:true}).decode(file.bytes)}catch{throw failure('ENOTSUP')}
    return {path,content,version:fileHash(file.bytes)}
  }
  async function replace(input:unknown,data:Buffer,version:string,actor:string){
    const path=fileRelativePath(input),current=await reader.download(path)
    if(fileHash(current.bytes)!==version)throw failure('ESTALE')
    if(fileHash(data)===version){await trimVersions(path,'',version);return {path,unchanged:true}}
    const target=await reader.target(path),saved=await record(path,'version',actor),stage=join(saved.dir,'replacement')
    await writeFile(stage,data,{flag:'wx'})
    if(windowsNetworkRoot(root)){
      await replacePreservingSecurity(root,stage,target.full,saved.data,version)
      await trimVersions(path,saved.metadata.id,fileHash(data))
      return {path,versionId:saved.metadata.id}
    }
    // Move the original before the replacement; retain it even if SMB fails midway.
    await rename(target.full,saved.data)
    try{
      if(fileHash(await readFile(saved.data))!==version)throw failure('ESTALE')
      await copyFile(stage,target.full,constants.COPYFILE_EXCL)
    }catch(error){try{await copyFile(saved.data,target.full,constants.COPYFILE_EXCL)}catch{}throw error}
    await rm(stage,{force:true})
    await trimVersions(path,saved.metadata.id,fileHash(data))
    return {path,versionId:saved.metadata.id}
  }
  async function trimVersions(path:string,newest:string,currentHash:string){
    const versions=await records('version',path),seen=new Set([currentHash])
    versions.sort((a,b)=>a.id===newest?-1:b.id===newest?1:b.created.localeCompare(a.created))
    let kept=0
    for(const item of versions){
      const saved=await stored(item.id),handle=await open(saved.data,'r')
      let bytes:Buffer
      try{if((await handle.stat()).size>25_000_000)throw failure('EFBIG');bytes=await handle.readFile()}finally{await handle.close()}
      const hash=fileHash(bytes)
      if(seen.has(hash)||kept>=2){await rm(saved.dir,{recursive:true,force:false});continue}
      else{seen.add(hash);kept++}
      // Older implementations retained the temporary replacement alongside data.
      await rm(join(saved.dir,'replacement'),{force:true})
    }
  }
  async function downloadVersion(id:string,input:unknown){return exclusive(async()=>{
    const saved=await stored(id),path=fileRelativePath(input)
    if(saved.metadata.kind!=='version'||saved.metadata.path!==path)throw failure('EACCES')
    await reader.target(path)
    const handle=await open(saved.data,'r')
    try{if((await handle.stat()).size>25_000_000)throw failure('EFBIG');return {name:path.split('/').pop()!,bytes:await handle.readFile()}}finally{await handle.close()}
  })}
  async function edit(input:unknown,content:string,version:string,actor:string){return exclusive(async()=>{
    const path=fileRelativePath(input)
    if(!editableFile(path)||Buffer.byteLength(content)>1_000_000||content.includes('\0'))throw failure('ENOTSUP')
    return replace(path,Buffer.from(content,'utf8'),version,actor)
  })}
  async function editOffice(input:unknown,data:Buffer,version:string,actor:string){return exclusive(async()=>{
    const path=fileRelativePath(input)
    if(!officeFile(path))throw failure('ENOTSUP')
    if(data.length>25_000_000)throw failure('EFBIG')
    if(data.length<4||data.readUInt32LE(0)!==0x04034b50)throw failure('EINVAL')
    return replace(path,data,version,actor)
  })}
  async function trash(input:unknown,actor:string){return exclusive(async()=>{
    const target=await reader.target(input)
    if(!target.path)throw failure('EACCES')
    const saved=await record(target.path,'trash',actor);await rename(target.full,saved.data)
    return {path:target.path,trashId:saved.metadata.id}
  })}
  async function restore(id:string){return exclusive(async()=>{
    const saved=await stored(id)
    if(saved.metadata.kind!=='trash')throw failure('EINVAL')
    if(now()>=Date.parse(trashExpires(saved.metadata.created)))throw failure('ESTALE')
    const dest=await destination(saved.metadata.path);await absent(dest.full)
    if(windowsNetworkRoot(root)){
      await movePreservingSecurity(root,saved.data,dest.full,(await lstat(saved.data)).isDirectory())
    }else if((await lstat(saved.data)).isDirectory()){
      await mkdir(dest.full)
      for(const name of await readdir(saved.data))await cp(join(saved.data,name),join(dest.full,name),{recursive:true,force:false,errorOnExist:true,dereference:false})
    }else await copyFile(saved.data,dest.full,constants.COPYFILE_EXCL)
    saved.metadata.restored=new Date().toISOString();await writeFile(saved.metaPath,JSON.stringify(saved.metadata))
    return {path:dest.path}
  })}
  async function restoreVersion(id:string,version:string,actor:string){return exclusive(async()=>{
    const saved=await stored(id)
    if(saved.metadata.kind!=='version')throw failure('EINVAL')
    const handle=await open(saved.data,'r')
    let bytes:Buffer
    try{if((await handle.stat()).size>25_000_000)throw failure('EFBIG');bytes=await handle.readFile()}finally{await handle.close()}
    return replace(saved.metadata.path,bytes,version,actor)
  })}
  async function purge(id:string,actor:string,expiredOnly=false){return exclusive(async()=>{
    if(!fileAdministrator(actor))throw failure('EACCES')
    const saved=await stored(id)
    if(saved.metadata.kind!=='trash')throw failure('EINVAL')
    const expires=Date.parse(trashExpires(saved.metadata.created))
    if(!Number.isFinite(expires)||(expiredOnly&&now()<expires))throw failure('EINVAL')
    // Only remove the validated data child of this UUID, never a client-supplied path.
    await rm(saved.data,{recursive:true,force:false})
    return {path:saved.metadata.path,id}
  })}
  async function move(input:unknown,folder:unknown){return exclusive(async()=>{
    const source=await reader.target(input),parent=await reader.target(folder)
    if(!(await lstat(source.full)).isFile()||!(await lstat(parent.full)).isDirectory())throw failure('EINVAL')
    const name=source.path.split('/').pop()!,dest=await destination(parent.path?parent.path+'/'+name:name)
    if(dest.path.toLowerCase()===source.path.toLowerCase())throw failure('EINVAL')
    // Hard-link creation is atomic and never replaces an existing destination.
    // If SMB does not support it, fail safely without a copy/delete fallback.
    await link(source.full,dest.full)
    await unlink(source.full)
    return {path:dest.path,from:source.path}
  })}
  async function renameItem(input:unknown,newName:unknown){return exclusive(async()=>{
    const name=fileRelativePath(newName)
    if(!name||name.includes('/'))throw failure('EINVAL')
    const source=await reader.target(input)
    if(!source.path)throw failure('EACCES')
    const parts=source.path.split('/');parts.pop()
    const dest=await destination([...parts,name].join('/'))
    if(source.path.toLowerCase()===dest.path.toLowerCase())throw failure('EINVAL')
    await absent(dest.full)
    if((await lstat(source.full)).isDirectory()){
      if(process.platform!=='win32')throw failure('ENOTSUP')
      // Directory.Move refuses existing destinations; do not use overwrite-capable rename.
      try{await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command','try { [System.IO.Directory]::Move($env:BETA_RENAME_SOURCE,$env:BETA_RENAME_DEST); exit 0 } catch { exit 1 }'],{windowsHide:true,timeout:30000,env:{...process.env,BETA_RENAME_SOURCE:source.full,BETA_RENAME_DEST:dest.full}})}
      catch(error){await absent(dest.full);throw error}
    }else{
      if(!(await lstat(source.full)).isFile())throw failure('EINVAL')
      await link(source.full,dest.full);await unlink(source.full)
    }
    return {path:dest.path,from:source.path}
  })}
  return {create,text,edit,editOffice,trash,restore,restoreVersion,records,purge,move,renameItem,downloadVersion,preservedPath:async(id:string)=>(await stored(id)).metadata.path}
}
function uuid(value:string){return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)}
