import {mkdir,readFile,writeFile,rename,readdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
type Note={id:string;actor:string;text:string;created:string}
type Data={path?:string;favorites:string[];comments:Note[]}
const root=resolve('.data/files-smb'),queues=new Map<string,Promise<unknown>>()
const key=(path:string)=>createHash('sha256').update(path.toLowerCase()).digest('hex')
export async function smbNotes(path:string):Promise<Data>{try{return JSON.parse(await readFile(join(root,key(path)+'.json'),'utf8'))}catch(error:any){if(error.code!=='ENOENT')throw error;return {favorites:[],comments:[]}}}
export async function changeSmbNotes(path:string,actor:string,action:string,data:Record<string,unknown>){
  const id=key(path),previous=queues.get(id)||Promise.resolve()
  const pending=previous.catch(()=>{}).then(async()=>{
    const notes=await smbNotes(path)
    notes.path=path
    if(action==='favorite'&&typeof data.value==='boolean'){notes.favorites=notes.favorites.filter(email=>email!==actor);if(data.value)notes.favorites.push(actor)}
    else if(action==='comment'&&typeof data.text==='string'&&data.text.trim()&&data.text.length<=4000){if(notes.comments.length>=1000)throw Error('Limite de comentários atingido.');notes.comments.push({id:randomUUID(),actor,text:data.text.trim(),created:new Date().toISOString()})}
    else throw Error('Ação inválida.')
    await mkdir(root,{recursive:true});const stage=join(root,id+'.'+randomUUID()+'.tmp');await writeFile(stage,JSON.stringify(notes),{flag:'wx',mode:0o600});await rename(stage,join(root,id+'.json'));return {ok:true}
  })
  queues.set(id,pending);try{return await pending}finally{if(queues.get(id)===pending)queues.delete(id)}
}
export async function smbFavoritePaths(actor:string){
  let names:string[]=[]
  try{names=await readdir(root)}catch(error:any){if(error.code!=='ENOENT')throw error}
  const result:string[]=[]
  for(const name of names.filter(name=>/^[a-f0-9]{64}\.json$/.test(name)).slice(0,1000)){
    const data=JSON.parse(await readFile(join(root,name),'utf8')) as Data
    if(data.path&&data.favorites.includes(actor))result.push(data.path)
  }
  return result
}
