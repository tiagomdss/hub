import { createError } from 'h3'
import { session,checkOrigin,soap } from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import { validateMailAction } from '../../utils/mail-actions'
import { folders,list,messageDetails } from '../../utils/mail-model'
import {spamSenderTarget} from '../../../shared/mail-spam-senders'
import {swapSpamSenders} from '../../utils/mail-senders'
export default defineEventHandler(async event=>{
  checkOrigin(event)
  const user=session(event)
  let bytes=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const data=Buffer.from(chunk);bytes+=data.length;if(bytes>20000)throw createError({statusCode:413,statusMessage:'Requisicao muito grande'});chunks.push(data)}
  let input:ReturnType<typeof validateMailAction>, senderTarget:unknown
  try{const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));input=validateMailAction(body);senderTarget=body.senderTarget}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Acao invalida'})}
  const key=`manage:${input.requestId}`
  if(user.writes.has(key))throw createError({statusCode:409,statusMessage:'Operacao ja iniciada. Atualize a caixa antes de repetir.'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  if(input.destination){
    const response=await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token)
    if(!folders(response).some(folder=>folder.id===input.destination))throw createError({statusCode:400,statusMessage:'Pasta de destino nao disponivel'})
  }
  user.writes.set(key,{state:'pending'})
  try{
    const addresses = new Map<string,string>()
    let senderWarning = ''
    if(senderTarget==='blocked'||senderTarget==='allowed'){
      for(let index=0;index<input.ids.length;index+=4){
        const messages=await Promise.all(input.ids.slice(index,index+4).map(async id=>{
          const result=await soap(event,'GetMsgRequest',{m:{id,read:0,max:1}},user.token)
          return list<any>(result.m)[0]
        }))
        for(const message of messages){
          if(!message||spamSenderTarget(input.action,String(message.l),input.destination)!==senderTarget)continue
          const from=messageDetails(message).from
          const address=from.length===1?from[0]?.address.trim():''
          if(address&&address.length<=256&&/^[^\s<>@,;]+@[a-z\d.-]+\.[a-z\d-]+$/i.test(address))addresses.set(address.toLowerCase(),address)
          else senderWarning='Alguns remetentes não puderam ser identificados para atualizar as listas.'
        }
      }
    }
    const response=await soap(event,'MsgActionRequest',{action:{id:input.ids.join(','),op:input.operation,...(input.destination?{l:input.destination}:{})}},user.token)
    const completed=String(response.action?.id||'').split(',')
    if(input.ids.some(id=>!completed.includes(id)))throw new Error('Partial result')
    user.writes.set(key,{state:'done',result:{id:input.ids.join(','),action:input.action}})
    if((senderTarget==='blocked'||senderTarget==='allowed')&&addresses.size){
      try{await swapSpamSenders(event,user.token,senderTarget,[...addresses.values()])}
      catch{senderWarning='Mensagens movidas, mas a atualização das listas de remetentes não foi confirmada. Confira em Filtros.'}
    }
    return {ok:true,count:input.ids.length,senderWarning}
  }catch{
    user.writes.set(key,{state:'unknown'})
    throw createError({statusCode:502,statusMessage:'Resultado nao confirmado ou parcial. Atualize a caixa e confira as mensagens antes de repetir.'})
  }
})
