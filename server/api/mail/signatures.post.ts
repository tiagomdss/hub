import { createError } from 'h3'
import { session,soap,checkOrigin } from '../../utils/carbonio'
import { validateSignature } from '../../utils/mail-signatures'
import { writeSignature, withSignatureWrite } from '../../utils/mail-signature-mutations'
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event)
  let size=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const data=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=data.length;if(size>350000)throw createError({statusCode:413});chunks.push(data)}
  let body:any
  try{body=validateSignature(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Assinatura invalida'})}
  return withSignatureWrite(user.email,()=>writeSignature(body,(operation,payload)=>soap(event,operation,payload,user.token)))
})
