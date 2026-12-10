import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'
import {mailJson} from '../../utils/mail-json'
import {list} from '../../utils/mail-model'
import {personalContact,validatePersonalContact} from '../../utils/mail-addressbook'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event)
  let input:ReturnType<typeof validatePersonalContact>
  try{input=validatePersonalContact(await mailJson(event))}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Contato inválido'})}
  const key='contact:'+input.requestId,previous=user.writes.get(key)
  if(previous?.state==='done')return previous.result
  if(previous||writing.has(user))throw createError({statusCode:409,statusMessage:'Atualize os contatos antes de repetir a operação'})
  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})
  writing.add(user)
  let started=false
  try{
    if(input.id){
      const found=await soap(event,'GetContactsRequest',{cn:[{id:input.id}]},user.token)
      const current=personalContact(list<any>(found.cn)[0])
      if(current?.readOnly)throw createError({statusCode:403,statusMessage:'Este contato é corporativo. A edição deve ser feita no LDAP, não no Hub.'})
      if(!current||current.version!==input.version)throw createError({statusCode:409,statusMessage:'O contato mudou. Atualize a lista antes de editar.'})
    }
    user.writes.set(key,{state:'pending'});started=true
    const fieldNames:Record<string,string>={name:'fullName',email:'email',phone:'mobilePhone',company:'company'}
    const a=Object.entries(input.fields).map(([name,value])=>({n:fieldNames[name],_content:value}))
    const result=await soap(event,input.id?'ModifyContactRequest':'CreateContactRequest',{...(input.id?{replace:0}:{}),cn:{...(input.id?{id:input.id}:{l:'7'}),a}},user.token)
    const id=String(list<any>(result.cn)[0]?.id||'')
    if(!/^\d+$/.test(id))throw new Error('Unconfirmed contact')
    const response={id,action:'contact'};user.writes.set(key,{state:'done',result:response});return response
  }catch(e){if(started){user.writes.set(key,{state:'unknown'});throw createError({statusCode:502,statusMessage:'Resultado não confirmado. Atualize a lista antes de tentar novamente.'})}throw e}
  finally{writing.delete(user)}
})
