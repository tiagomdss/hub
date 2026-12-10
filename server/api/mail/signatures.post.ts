import { createError } from 'h3'
import { session,soap,checkOrigin } from '../../utils/carbonio'
import { signatures,validateSignature,signaturePrefs,signatureDefaults } from '../../utils/mail-signatures'
import {outgoingHtml} from '../../utils/mail-rich'
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event)
  let size=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const data=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=data.length;if(size>350000)throw createError({statusCode:413});chunks.push(data)}
  let body:any
  try{body=validateSignature(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Assinatura invalida'})}
  const owned=signatures(await soap(event,'GetSignaturesRequest',{},user.token))
  if(body.action==='defaults'){
    if([body.newMessages,body.replies].some(id=>id&&!owned.some(s=>s.id===id)))throw createError({statusCode:400,statusMessage:'Escolha assinaturas da sua conta'})
    await soap(event,'ModifyPrefsRequest',{_attrs:{[signaturePrefs[0]]:body.newMessages,[signaturePrefs[1]]:body.replies}},user.token)
    const saved=signatureDefaults(await soap(event,'GetPrefsRequest',{pref:signaturePrefs.map(name=>({name}))},user.token))
    if(saved.newMessages!==body.newMessages||saved.replies!==body.replies)throw createError({statusCode:502,statusMessage:'O servidor não confirmou os padrões de assinatura. Atualize a lista antes de repetir.'})
    return {saved:true}
  }
  if(body.id&&!owned.some(s=>s.id===body.id))throw createError({statusCode:404,statusMessage:'Assinatura nao encontrada'})
  if(body.id&&owned.find(s=>s.id===body.id)?.version!==body.previousVersion)throw createError({statusCode:409,statusMessage:'A assinatura foi alterada. Atualize antes de salvar.'})
  const id=body.id||body.requestId
  const previous=owned.find(s=>s.id===id)
  if(!body.id&&previous){
    if(previous.name===body.name.trim()&&previous.text===body.text&&previous.html===outgoingHtml(body.html||''))return {saved:true,id}
    throw createError({statusCode:409,statusMessage:'Assinatura ja existe. Atualize a lista antes de repetir.'})
  }
  await soap(event,body.id?'ModifySignatureRequest':'CreateSignatureRequest',{signature:{id,name:body.name.trim(),content:[{type:'text/plain',_content:body.text},...(body.html?[{type:'text/html',_content:outgoingHtml(body.html)}]:[])]}},user.token)
  return {saved:true,id}
})
