import {mkdir,writeFile,readFile,readdir,stat,lstat} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {localOfficeDocument} from '../../shared/office-local.ts'
import {officeFile} from '../../shared/files.ts'

export function createLocalOfficeCatalog(root:string){
  const documents=join(root,'documents'),catalog=join(root,'catalog')
  async function upload(name:string,bytes:Buffer,owner='tiago.martins@ntl.com.br'){
    if(typeof name!=='string'||!name||name.length>255||/[\\/\x00-\x1f\x7f]/.test(name)||!officeFile(name))throw Object.assign(new Error('Envie um arquivo DOCX, XLSX ou PPTX.'),{statusCode:400})
    if(bytes.length>25_000_000)throw Object.assign(new Error('O limite é de 25 MB por arquivo.'),{statusCode:413})
    if(bytes.length<4||bytes.readUInt32LE(0)!==0x04034b50)throw Object.assign(new Error('O arquivo não é um documento Office válido.'),{statusCode:400})
    await mkdir(documents,{recursive:true});await mkdir(catalog,{recursive:true})
    const id='local-'+randomUUID()+'.'+name.split('.').pop()!.toLowerCase()
    await writeFile(join(documents,id),bytes,{flag:'wx',mode:0o600})
    await writeFile(join(catalog,id+'.json'),JSON.stringify({name,owner}),{flag:'wx',mode:0o600})
    return {id,name}
  }
  async function list(){
    await mkdir(documents,{recursive:true})
    const result=[]
    for(const id of (await readdir(documents)).filter(localOfficeDocument)){
      if(id.startsWith('onlyoffice-')||id.startsWith('smb-'))continue
      const file=join(documents,id)
      if((await lstat(file)).isSymbolicLink())continue
      const info=await stat(file);if(!info.isFile())continue
      let name=id
      try{const metadata=JSON.parse(await readFile(join(catalog,id+'.json'),'utf8'));if(typeof metadata.name==='string')name=metadata.name}catch{}
      result.push({id,name,size:info.size,modified:info.mtime.toISOString(),type:id.split('.').pop()!})
    }
    return result.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
  }
  return {upload,list}
}
