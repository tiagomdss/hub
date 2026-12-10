import {readFile,writeFile,rename,mkdir,readdir,open,lstat,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {createLocalOfficeCatalog} from './office-local-catalog.ts'
import {localOfficeDocument} from '../../shared/office-local.ts'
import {filesTestAccount,fileAdministrator,trashExpires} from '../../shared/files.ts'

export const localLibraryMembers=[{email:filesTestAccount,name:'Tiago Martins'},{email:'wagner.calazans@ntl.com.br',name:'Wagner Calazans'}]
type Grant={email:string;role:'read'|'write'}
type Entry={id:string;actor:string;text:string;created:string}
type Metadata={name:string;owner:string;grants:Grant[];favorites:string[];comments:Entry[];activity:Entry[];deletedAt?:string;purged?:boolean;source?:'upload'|'chat'}
const queues=new Map<string,Promise<unknown>>()
const fail=(statusCode:number,message:string)=>Object.assign(new Error(message),{statusCode})
export function createLocalOfficeLibrary(root:string,now=()=>Date.now()){
  const catalog=createLocalOfficeCatalog(root),dir=join(root,'catalog')
  function valid(id:string){if(!localOfficeDocument(id)||id.startsWith('onlyoffice-')||id.startsWith('smb-'))throw fail(400,'Identificador de arquivo inválido.');return id}
  async function exclusive<T>(id:string,task:()=>Promise<T>){
    const key=join(root,id),previous=queues.get(key)||Promise.resolve()
    const pending=previous.catch(()=>{}).then(task);queues.set(key,pending)
    try{return await pending}finally{if(queues.get(key)===pending)queues.delete(key)}
  }
  async function metadata(id:string):Promise<Metadata>{
    valid(id)
    let data:Partial<Metadata>={}
    try{data=JSON.parse(await readFile(join(dir,id+'.json'),'utf8'))}catch(e:any){if(e.code!=='ENOENT')throw e}
    return {name:data.name||id,owner:data.owner||filesTestAccount,grants:data.grants||[],favorites:data.favorites||[],comments:data.comments||[],activity:data.activity||[],deletedAt:data.deletedAt,purged:data.purged,source:data.source||'upload'}
  }
  async function persist(id:string,data:Metadata){
    await mkdir(dir,{recursive:true})
    const stage=join(dir,id+'.'+randomUUID()+'.tmp')
    await writeFile(stage,JSON.stringify(data),{flag:'wx',mode:0o600});await rename(stage,join(dir,id+'.json'))
  }
  function role(meta:Metadata,actor:string){return meta.owner===actor?'owner':meta.grants.find(g=>g.email===actor)?.role}
  function access(meta:Metadata,actor:string,write=false,trash=false){
    const permission=role(meta,actor)
    if(!permission||meta.purged||(!trash&&meta.deletedAt)||(write&&permission==='read'))throw fail(403,'Sua conta não tem permissão para esta ação.')
    return permission
  }
  const entry=(actor:string,text:string):Entry=>({id:randomUUID(),actor,text,created:new Date(now()).toISOString()})
  async function file(id:string){
    const path=join(root,'documents',valid(id)),info=await lstat(path)
    if(!info.isFile()||info.isSymbolicLink())throw fail(403,'Arquivo indisponível.')
    if(info.size>25_000_000)throw fail(413,'O limite é de 25 MB.')
    return {path,info}
  }
  async function list(actor:string){
    const result=[]
    for(const doc of await catalog.list()){
      let meta=await metadata(doc.id)
      if(meta.deletedAt&&!meta.purged&&now()>=Date.parse(trashExpires(meta.deletedAt))){
        await exclusive(doc.id,async()=>{
          const expired=await metadata(doc.id)
          if(!expired.deletedAt||expired.purged||now()<Date.parse(trashExpires(expired.deletedAt)))return
          expired.purged=true;expired.activity.push(entry('system:retention','Excluído pela retenção de 30 dias'));await persist(doc.id,expired)
          await rm((await file(doc.id)).path)
          for(const version of await versions(doc.id))await rm(join(root,'documents','.versions',doc.id,version.id))
        })
        meta=await metadata(doc.id)
      }
      const permission=role(meta,actor)
      if(!permission||meta.purged)continue
      result.push({...doc,name:meta.name,owner:meta.owner,role:permission,favorite:meta.favorites.includes(actor),shared:meta.grants.length>0,deletedAt:meta.deletedAt,expires:meta.deletedAt?trashExpires(meta.deletedAt):undefined,source:meta.source})
    }
    return {documents:result,account:actor,members:localLibraryMembers,administrator:fileAdministrator(actor)}
  }
  async function versions(id:string){
    const path=join(root,'documents','.versions',valid(id))
    let names:string[]=[]
    try{names=await readdir(path)}catch(e:any){if(e.code!=='ENOENT')throw e}
    const result=[]
    for(const version of names.filter(name=>/^\d{13}-[a-f0-9]{64}$/.test(name)).sort().reverse().slice(0,2)){
      const info=await lstat(join(path,version));if(!info.isFile()||info.isSymbolicLink())continue
      result.push({id:version,created:new Date(Number(version.split('-')[0])).toISOString(),size:info.size})
    }
    return result
  }
  async function details(id:string,actor:string){
    const meta=await metadata(id);const permission=access(meta,actor,false,true);await file(id)
    const editorActivity:Entry[]=[]
    let logs:string[]=[]
    try{logs=await readdir(join(root,'documents','.activity'))}catch(e:any){if(e.code!=='ENOENT')throw e}
    for(const name of logs.filter(name=>/^\d{13}-[a-f0-9]{16}\.json$/.test(name)).sort().reverse().slice(0,1000)){
      try{const saved=JSON.parse(await readFile(join(root,'documents','.activity',name),'utf8'));if(saved.document===id)editorActivity.push({id:name,actor:saved.actor,text:saved.text,created:saved.created})}catch{}
    }
    return {id,name:meta.name,owner:meta.owner,role:permission,grants:permission==='read'?[]:meta.grants,comments:meta.comments,activity:[...meta.activity,...editorActivity].sort((a,b)=>b.created.localeCompare(a.created)).slice(0,100),versions:await versions(id),deletedAt:meta.deletedAt}
  }
  async function action(id:string,actor:string,body:Record<string,unknown>){return exclusive(valid(id),async()=>{
    const meta=await metadata(id),operation=body.action
    const permission=access(meta,actor,!['favorite','comment'].includes(String(operation)),operation==='restore'||operation==='purge')
    await file(id)
    if(operation==='favorite'){
      if(typeof body.value!=='boolean')throw fail(400,'Valor inválido.')
      meta.favorites=meta.favorites.filter(email=>email!==actor);if(body.value)meta.favorites.push(actor)
    }else if(operation==='comment'){
      if(typeof body.text!=='string'||!body.text.trim()||body.text.length>4000)throw fail(400,'Escreva até 4.000 caracteres.')
      if(meta.comments.length>=1000)throw fail(409,'Esta conversa atingiu o limite local de comentários.')
      meta.comments.push(entry(actor,body.text.trim()));meta.activity.push(entry(actor,'Comentário adicionado'))
    }else if(operation==='grant'||operation==='revoke'){
      if(permission==='read')throw fail(403,'Somente quem pode editar pode compartilhar.')
      const email=typeof body.email==='string'?body.email.toLowerCase().trim():''
      if(!localLibraryMembers.some(member=>member.email===email)||email===meta.owner)throw fail(400,'Escolha outra conta habilitada neste laboratório.')
      if(operation==='grant'&&!['read','write'].includes(String(body.role)))throw fail(400,'Permissão inválida.')
      meta.grants=meta.grants.filter(grant=>grant.email!==email)
      if(operation==='grant')meta.grants.push({email,role:body.role as Grant['role']})
      meta.activity.push(entry(actor,operation==='revoke'?'Acesso removido de '+email:'Acesso de '+String(body.role==='read'?'leitura':'edição')+' concedido a '+email))
    }else if(operation==='rename'){
      if(typeof body.name!=='string'||!body.name.trim()||body.name.length>255||/[\\/\x00-\x1f\x7f]/.test(body.name)||body.name.split('.').pop()?.toLowerCase()!==id.split('.').pop())throw fail(400,'Mantenha a extensão e use um nome válido.')
      meta.activity.push(entry(actor,'Renomeado de '+meta.name+' para '+body.name.trim()));meta.name=body.name.trim()
    }else if(operation==='trash'){
      meta.deletedAt=new Date(now()).toISOString();meta.activity.push(entry(actor,'Movido para a lixeira'))
    }else if(operation==='restore'){
      if(!meta.deletedAt)throw fail(409,'O documento não está na lixeira.')
      if(now()>=Date.parse(trashExpires(meta.deletedAt)))throw fail(409,'O período de restauração terminou.')
      delete meta.deletedAt;meta.activity.push(entry(actor,'Restaurado da lixeira'))
    }else if(operation==='purge'){
      if(!fileAdministrator(actor)||!meta.deletedAt)throw fail(403,'A exclusão definitiva exige administrador e um item na lixeira.')
      // Revoke editor access before removing the payload. Keep the audit metadata.
      meta.purged=true;meta.activity.push(entry(actor,'Excluído definitivamente'));await persist(id,meta)
      await rm((await file(id)).path)
      for(const version of await versions(id))await rm(join(root,'documents','.versions',id,version.id))
      return {ok:true}
    }else throw fail(400,'Ação desconhecida.')
    meta.activity=meta.activity.slice(-1000);await persist(id,meta);return {ok:true}
  })}
  async function upload(actor:string,name:string,bytes:Buffer){
    const doc=await catalog.upload(name,bytes,actor)
    await persist(doc.id,{name,owner:actor,grants:[],favorites:[],comments:[],activity:[entry(actor,'Arquivo enviado')],source:'upload'})
    return doc
  }
  async function download(id:string,actor:string,version?:string){
    const meta=await metadata(id);access(meta,actor);await file(id)
    let path=join(root,'documents',id)
    if(version){if(!(await versions(id)).some(item=>item.id===version))throw fail(404,'Versão não encontrada.');path=join(root,'documents','.versions',id,version)}
    const handle=await open(path,'r')
    let bytes:Buffer
    try{if((await handle.stat()).size>25_000_000)throw fail(413,'Arquivo acima do limite.');bytes=await handle.readFile()}finally{await handle.close()}
    await exclusive(id,async()=>{const current=await metadata(id);access(current,actor);current.activity.push(entry(actor,version?'Versão anterior baixada':'Download solicitado'));current.activity=current.activity.slice(-1000);await persist(id,current)})
    return {name:meta.name,bytes}
  }
  async function opened(id:string,actor:string){return exclusive(id,async()=>{const meta=await metadata(id);const permission=access(meta,actor);await file(id);meta.activity.push(entry(actor,'Aberto no Collabora'));meta.activity=meta.activity.slice(-1000);await persist(id,meta);return {name:meta.name,readOnly:permission==='read'}})}
  return {list,details,action,upload,download,opened}
}
