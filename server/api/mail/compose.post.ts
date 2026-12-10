import { createError } from 'h3'
import { checkOrigin, session, soap } from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import { validateCompose, validateFiles } from '../../utils/mail-compose'
import { uploadFiles } from '../../utils/mail-upload'
import { list, attachments } from '../../utils/mail-model'
import { composeMime } from '../../utils/mail-rich'
import {extractInlineImages} from '../../utils/mail-inline-images'
export default defineEventHandler(async event => {
  checkOrigin(event)
  const user = session(event)
  // Bound the actual stream, including chunked requests, before parsing JSON/base64.
  const chunks: Buffer[] = []; let bytes = 0
  for await (const chunk of event.node.req) {
    const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += data.length
    if (bytes > 15_000_000) throw createError({ statusCode:413,statusMessage:'Mensagem acima do limite do piloto' })
    chunks.push(data)
  }
  let body: any, input: ReturnType<typeof validateCompose>
  const files: { name:string; data:Buffer }[]=[]
  try {
    body=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(!['send','draft'].includes(body.action))throw new Error('Acao invalida')
    input=validateCompose(body,body.action==='draft')
    if(body.confirmed!==true)throw new Error('Confirme a operacao explicitamente')
    if(!Array.isArray(body.originalParts)||body.originalParts.length>25||body.originalParts.some((p:unknown)=>typeof p!=='string'||!/^\d+(\.\d+)*$/.test(p))||(body.originalParts.length&&!input.originalId))throw new Error('Anexos originais invalidos')
    files.push(...validateFiles(body.files))
  }catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Mensagem invalida'})}
  const key=`${body.action}:${input.requestId}`
  let inline:ReturnType<typeof extractInlineImages>
  try{inline=extractInlineImages(input.html||'')}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Imagem invalida'})}
  if([...files,...inline.images].reduce((total,file)=>total+file.data.length,0)>10_000_000)throw createError({statusCode:400,statusMessage:'Imagens e anexos excedem o limite total de 10 MB'})
  const previous=user.writes.get(key)
  if(previous?.state==='done')return previous.result
  if(previous)throw createError({statusCode:409,statusMessage:'Operacao ja iniciada. Confira Enviados ou Rascunhos antes de repetir.'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  user.writes.set(key,{state:'pending'})
  try{
    if(input.draftId){
      const existing=await soap(event,'GetMsgRequest',{m:{id:input.draftId,read:0,html:0,max:1}},user.token)
      if(!String(list<any>(existing.m)[0]?.f||'').includes('d'))throw new Error('Mensagem nao e um rascunho')
    }
    if(body.originalParts.length){
      const original=await soap(event,'GetMsgRequest',{m:{id:input.originalId,read:0,html:0,max:1}},user.token)
      const allowed=attachments(list<any>(original.m)[0]||{})
      if(body.originalParts.some((part:string)=>!allowed.some(file=>file.part===part)))throw new Error('Anexo original nao autorizado')
    }
    const aid=files.length?await uploadFiles(event,files,user.token):undefined
    const inlineParts:Record<string,unknown>[]=[]
    for(const image of inline.images){const imageId=await uploadFiles(event,[{name:image.name,data:image.data}],user.token);inlineParts.push({ct:image.type,ci:image.cid,attach:{aid:imageId}})}
    const content=composeMime(input.text,input.html?inline.html:undefined)
    const m:Record<string,unknown>={
      e:[{t:'f',a:user.email},...input.to.map(a=>({t:'t',a})),...input.cc.map(a=>({t:'c',a})),...input.bcc.map(a=>({t:'b',a}))],
      su:{_content:input.subject},mp:inlineParts.length?[{ct:'multipart/related',mp:[...content,...inlineParts]}]:content,
      ...(aid||body.originalParts.length?{attach:{...(aid?{aid}:{}),...(body.originalParts.length?{mp:body.originalParts.map((part:string)=>({mid:input.originalId,part}))}:{})}}:{}),...(input.originalId?{origid:input.originalId,rt:input.replyType}:{}),
      ...(body.action==='draft'&&input.draftId?{id:input.draftId}:{}),
      ...(body.action==='send'&&input.draftId?{did:input.draftId}:{}),
    }
    const response=await soap(event,body.action==='send'?'SendMsgRequest':'SaveDraftRequest',{m,...(body.action==='send'?{suid:input.requestId}: {})},user.token)
    const result={id:String(list<any>(response.m)[0]?.id||''),action:body.action as string}
    if(body.action==='draft'&&!result.id)throw new Error('Rascunho sem identificador confirmado')
    user.writes.set(key,{state:'done',result})
    return result
  }catch{
    // A lost response does not prove failure. Never automatically retry a possible send.
    user.writes.set(key,{state:'unknown'})
    throw createError({statusCode:502,statusMessage:'Nao foi possivel confirmar o resultado. Confira Enviados ou Rascunhos antes de tentar novamente.'})
  }
})
