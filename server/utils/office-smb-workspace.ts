import {mkdir,writeFile,readFile,rename,readdir,open,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {fileRelativePath,officeFile} from '../../shared/files.ts'

const digest=(data:Buffer|string)=>createHash('sha256').update(data).digest('hex')
const failure=(statusCode:number,message:string)=>Object.assign(new Error(message),{statusCode})
const uuid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value)
type Lease={path:string;actor:string;baseline:string;generation:string;expires:number;readOnly:boolean;busy:boolean;authorize:()=>Promise<void>;commit:(bytes:Buffer,baseline:string,id:string)=>Promise<unknown>}
export function smbOfficeId(path:string){const safe=fileRelativePath(path);if(!safe||!officeFile(safe))throw failure(400,'Escolha um DOCX, XLSX ou PPTX.');return 'smb-'+digest(safe.toLowerCase())+'.'+safe.split('.').pop()!.toLowerCase()}
export function createSmbOfficeWorkspace(root:string,now=()=>Date.now()){
  const leases=new Map<string,Lease>(),queue=join(root,'documents','.smb-queue'),agent=randomUUID();let processing=false,preparation:Promise<unknown>=Promise.resolve()
  async function atomic(path:string,value:string|Buffer){const stage=path+'.'+randomUUID()+'.tmp';await writeFile(stage,value,{flag:'wx',mode:0o600});await rename(stage,path)}
  type Preparation={path:string;actor:string;bytes:Buffer;readOnly:boolean;authorize:Lease['authorize'];commit:Lease['commit']}
  async function doPrepare(input:Preparation){
    const id=smbOfficeId(input.path),baseline=digest(input.bytes)
    if(input.bytes.length>25_000_000)throw failure(413,'O limite de edição é de 25 MB.')
    let lease=leases.get(id)
    if(lease&&lease.expires>now()){
      if(lease.actor!==input.actor||lease.busy||lease.baseline!==baseline)throw failure(409,'Este documento está em gravação ou mudou fora do editor. Feche a sessão anterior antes de reabrir.')
      lease.expires=now()+1800000;lease.authorize=input.authorize;lease.commit=input.commit;lease.readOnly=input.readOnly
    }else{
      if(leases.size>=8)throw failure(429,'Feche um documento antes de abrir outro. Limite local de oito documentos.')
      await mkdir(join(root,'documents'),{recursive:true});await mkdir(join(root,'catalog'),{recursive:true});await mkdir(queue,{recursive:true})
      lease={path:input.path,actor:input.actor,authorize:input.authorize,commit:input.commit,readOnly:input.readOnly,baseline,generation:randomUUID(),expires:now()+1800000,busy:false}
      await atomic(join(root,'documents',id),input.bytes);leases.set(id,lease)
    }
    await atomic(join(root,'catalog',id+'.json'),JSON.stringify({name:input.path.split('/').pop(),owner:input.actor,origin:'smb',agent,sourcePath:input.path,generation:lease.generation,expires:lease.expires,readOnly:lease.readOnly,grants:[]}))
    return {id,name:input.path.split('/').pop()!,readOnly:input.readOnly}
  }
  async function process(){
    if(processing)return
    processing=true
    try{
      await mkdir(queue,{recursive:true})
      for(const name of (await readdir(queue)).filter(name=>/^[a-f0-9-]{36}\.json$/.test(name)).slice(0,8)){
        const requestId=name.slice(0,-5);if(!uuid(requestId))continue
        const requestPath=join(queue,name)
        let job:any
        try{
          const raw=await readFile(requestPath,'utf8');if(raw.length>4096)throw failure(400,'Solicitação inválida.');job=JSON.parse(raw)
          if(job.agent!==agent)continue
          const lease=leases.get(job.document)
          if(!lease||lease.expires<=now()||lease.actor!==job.actor||lease.generation!==job.generation||lease.readOnly)throw failure(403,'A sessão SMB não está autorizada. Reabra o documento.')
          if(lease.busy)continue
          lease.busy=true
          try{
            await lease.authorize()
            const handle=await open(join(queue,requestId+'.bin'),'r');let bytes:Buffer
            try{if((await handle.stat()).size>25_000_000)throw failure(413,'Arquivo acima de 25 MB.');bytes=await handle.readFile()}finally{await handle.close()}
            if(digest(bytes)!==job.after||lease.baseline!==job.before)throw failure(409,'Conflito de versão. A cópia de recuperação local foi preservada.')
            await lease.commit(bytes,lease.baseline,requestId)
            lease.baseline=job.after
            await atomic(join(queue,requestId+'.ack'),JSON.stringify({ok:true,hash:job.after}))
          }finally{lease.busy=false}
        }catch(error:any){if(!job&&error.code==='ENOENT')continue;await atomic(join(queue,requestId+'.ack'),JSON.stringify({ok:false,status:error.statusCode||503,error:error.statusMessage||(error.statusCode?error.message:'Não foi possível salvar no SMB.')}))}
        finally{if(!job||job.agent===agent)await rm(requestPath,{force:true})}
      }
      for(const [id,lease] of leases){
        if(lease.expires>now()||lease.busy)continue
        // Only generated cache leaves are removed, never files in the SMB share.
        await rm(join(root,'catalog',id+'.json'),{force:true});await rm(join(root,'documents',id),{force:true});leases.delete(id)
      }
    }finally{processing=false}
  }
  function prepare(input:Preparation){const result=preparation.catch(()=>{}).then(()=>doPrepare(input));preparation=result;return result}
  return {prepare,process}
}
