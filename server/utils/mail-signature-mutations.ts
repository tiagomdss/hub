import {createError} from 'h3'
import {outgoingHtml} from './mail-rich.ts'
import {signatures, signatureDefaults, signaturePrefs} from './mail-signatures.ts'
import type {SoapNode} from './mail-model.ts'

type Defaults=ReturnType<typeof signatureDefaults>
type Command=(op:string,payload:SoapNode)=>Promise<SoapNode>
const fail=(statusCode:number,message:string)=>createError({statusCode,message,data:{message}})
const stale=()=>fail(409,'A assinatura ou os padrões mudaram. Atualize a lista antes de continuar.')
const fields=['newMessages','replies'] as const
const active=new Set<string>()
// Serialize writes through this Hub instance. Carbonio has no cross-client compare-and-swap.
export async function withSignatureWrite<T>(email:string,work:()=>Promise<T>){
  const key=email.toLowerCase()
  if(active.has(key))throw fail(409,'Outra alteração de assinatura está em andamento. Atualize a lista.')
  active.add(key)
  try{return await work()}finally{active.delete(key)}
}

export async function writeSignature(body:ReturnType<typeof import('./mail-signatures.ts').validateSignature>,call:Command){
  const readList=async()=>signatures(await call('GetSignaturesRequest',{}))
  const readDefaults=async()=>signatureDefaults(await call('GetPrefsRequest',{pref:signaturePrefs.map(name=>({name}))}))
  const setFields=async(changes:Partial<Defaults>)=>{
    const attrs:Record<string,string>={}
    fields.forEach((key,i)=>{if(changes[key]!==undefined)attrs[signaturePrefs[i]!]=changes[key]!})
    if(Object.keys(attrs).length)await call('ModifyPrefsRequest',{_attrs:attrs})
  }
  const owned=await readList()
  if(body.action==='defaults'){
    if(fields.some(key=>body[key]&&!owned.some(s=>s.id===body[key])))throw fail(400,'Escolha assinaturas da sua conta.')
    const current=await readDefaults()
    if(fields.every(key=>current[key]===body[key]))return {saved:true}
    if(fields.some(key=>current[key]!==body.previousDefaults[key]))throw stale()
    await setFields(Object.fromEntries(fields.filter(key=>current[key]!==body[key]).map(key=>[key,body[key]])))
    const actual=await readDefaults()
    if(fields.some(key=>actual[key]!==body[key]))throw fail(502,'O servidor não confirmou os padrões. Atualize a lista antes de repetir.')
    return {saved:true}
  }
  const id:string=body.id||body.requestId
  const previous=owned.find(s=>s.id===id)
  if(body.id&&!previous)throw fail(404,'Assinatura não encontrada. Atualize a lista.')
  if(body.id&&previous?.version!==body.previousVersion)throw stale()
  if(body.action==='delete'){
    const current=await readDefaults()
    if(fields.some(key=>(current[key]===id)!==(body.previousDefaults[key]===id)))throw stale()
    const used=fields.filter(key=>current[key]===id)
    // Clear only the references included in the confirmation; never assign a replacement.
    // Clear BEFORE deleting: a preference rejection must not leave a dangling reference.
    if(used.length){
      try{
        await setFields(Object.fromEntries(used.map(key=>[key,''])))
        const verified=await readDefaults()
        if(used.some(key=>verified[key]!==''))throw stale()
      }catch{throw fail(502,'A assinatura não foi excluída. Confira os padrões na lista antes de repetir.')}
    }
    try{
      await call('DeleteSignatureRequest',{signature:{id}})
      if((await readList()).some(s=>s.id===id))throw stale()
    }catch{throw fail(502,'Exclusão não confirmada. Atualize a lista antes de repetir.'+(used.length?' O uso automático já foi removido.':''))}
    return {saved:true,id}
  }
  const name=body.name.trim(), html=outgoingHtml(body.html||'')
  if(!body.id&&previous){
    if(previous.name===name&&previous.text===body.text&&previous.html===html)return {saved:true,id}
    throw fail(409,'Este pedido de criação já foi usado. Atualize a lista.')
  }
  if(owned.some(s=>s.id!==id&&s.name.toLowerCase()===name.toLowerCase()))throw fail(422,'Você já tem uma assinatura com esse nome. Escolha outro nome.')
  const before=!body.id?await readDefaults():null
  await call(body.id?'ModifySignatureRequest':'CreateSignatureRequest',{signature:{id,name,content:[{type:'text/plain',_content:body.text},...(html?[{type:'text/html',_content:html}]:[])]}})
  // Carbonio can automatically choose a newly created signature. Preserve an explicit
  // "no signature" preference without touching unrelated IDs (including external edits).
  if(before){
    try{
      const after=await readDefaults(), automatic=fields.filter(k=>before[k]===''&&after[k]===id)
      if(automatic.length){
        await setFields(Object.fromEntries(automatic.map(k=>[k,''])))
        const saved=await readDefaults()
        if(automatic.some(k=>saved[k]===id))throw stale()
      }
    }catch{return {saved:true,id,warning:'Assinatura criada. Confira os padrões de uso: o servidor pode tê-la definido como automática.'}}
  }
  return {saved:true,id}
}
