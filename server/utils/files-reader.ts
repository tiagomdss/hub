import {lstat,realpath,opendir,open} from 'node:fs/promises'
import {resolve,relative,isAbsolute,sep} from 'node:path'
import type {StorageEntry} from '../../shared/files.ts'
import {fileRelativePath} from '../../shared/files.ts'

// Reject junctions/symlinks rather than following them outside the share.
export function createFilesReader(root:string){
  async function target(input:unknown){
    const path=fileRelativePath(input),base=await realpath(root)
    let current=base
    for(const segment of path?path.split('/'):[]){current=resolve(current,segment);if((await lstat(current)).isSymbolicLink())throw Object.assign(new Error('Link blocked'),{code:'EACCES'})}
    const canonical=await realpath(current),rest=relative(base,canonical)
    if(rest==='..'||rest.startsWith('..'+sep)||isAbsolute(rest))throw Object.assign(new Error('Outside root'),{code:'EACCES'})
    return {path,full:canonical}
  }
  async function list(input:unknown){
    const location=await target(input),entries:StorageEntry[]=[]
    if(!(await lstat(location.full)).isDirectory())throw Object.assign(new Error('Not a folder'),{code:'ENOTDIR'})
    let scanned=0,truncated=false
    const directory=await opendir(location.full)
    for await(const item of directory){
      if(++scanned>500){truncated=true;break}
      if(item.isSymbolicLink()||!item.isDirectory()&&!item.isFile())continue
      const path=location.path?location.path+'/'+item.name:item.name
      try{
        const safe=await target(path),stat=await lstat(safe.full)
        entries.push({name:item.name,path,kind:stat.isDirectory()?'folder':'file',size:stat.size,modified:stat.mtime.toISOString()})
      }catch{/* Inaccessible and unsafe entries are not disclosed. */}
    }
    entries.sort((a,b)=>(a.kind==='folder'?0:1)-(b.kind==='folder'?0:1)||a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
    return {entries,truncated,path:location.path}
  }
  async function download(input:unknown){
    const location=await target(input)
    if(!location.path)throw Object.assign(new Error('Not a file'),{code:'EISDIR'})
    const handle=await open(location.full,'r')
    try{
      const stat=await handle.stat()
      if(!stat.isFile())throw Object.assign(new Error('Not a file'),{code:'EISDIR'})
      if(stat.size>25_000_000)throw Object.assign(new Error('Too large'),{code:'EFBIG'})
      // Read at most the accepted size even if another SMB client grows the file concurrently.
      const bytes=Buffer.alloc(stat.size)
      let count=0
      while(count<bytes.length){const read=await handle.read(bytes,count,bytes.length-count,count);if(!read.bytesRead)break;count+=read.bytesRead}
      return {bytes:bytes.subarray(0,count),name:location.path.split('/').at(-1)!,path:location.path}
    }finally{await handle.close()}
  }
  return {list,download,target}
}
