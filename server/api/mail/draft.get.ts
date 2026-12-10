import {getQuery,createError} from 'h3'
import {soap,session} from '../../utils/carbonio'
import {list,messageSummary,messageDetails,plainText,htmlText,attachments,inlineParts} from '../../utils/mail-model'
import {draftEditorHtml} from '../../utils/mail-rich'
export default defineEventHandler(async event=>{
  const user=session(event),{id}=getQuery(event)
  if(typeof id!=='string'||!/^\d+$/.test(id))throw createError({statusCode:400,statusMessage:'Rascunho invalido'})
  const result=await soap(event,'GetMsgRequest',{m:{id,read:0,html:1,neuter:1,max:500000}},user.token)
  const message=list<any>(result.m)[0]
  if(!message||!String(message.f||'').includes('d'))throw createError({statusCode:400,statusMessage:'Esta mensagem nao e um rascunho editavel'})
  const html=htmlText(message)
  return {...messageSummary(message),subject:String(message.su||''),...messageDetails(message),bcc:list<any>(message.e).filter(e=>e.t==='b').map(e=>({name:String(e.p||''),address:String(e.a||'')})),text:plainText(message),html:draftEditorHtml(html,id,inlineParts(message)),attachments:attachments(message)}
})
