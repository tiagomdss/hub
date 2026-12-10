import {createError} from 'h3'

import {session,checkOrigin,soap} from '../../utils/carbonio'

import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'

import {folders,list} from '../../utils/mail-model'

import {validateFolderOperation} from '../../utils/mail-folders'

export default defineEventHandler(async event=>{

  checkOrigin(event);const user=session(event)

  const chunks:Buffer[]=[];let bytes=0

  for await(const chunk of event.node.req){const data=Buffer.from(chunk);bytes+=data.length;if(bytes>8000)throw createError({statusCode:413,statusMessage:'Requisicao muito grande'});chunks.push(data)}

  let input:ReturnType<typeof validateFolderOperation>

  try{input=validateFolderOperation(JSON.parse(Buffer.concat(chunks).toString('utf8')))}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Pasta invalida'})}

  const key=`folder:${input.requestId}`

  if(user.writes.has(key))throw createError({statusCode:409,statusMessage:'Operacao ja iniciada. Atualize a lista antes de repetir.'})

  if(user.writes.size>=SESSION_WRITE_LIMIT)throw createError({statusCode:429,statusMessage:'Limite de seguranca da sessao atingido. Entre novamente antes de novas operacoes.'})

  const current=folders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))

  const target=current.find(folder=>folder.id===input.id)

  if(input.id!=='1'&&!target)throw createError({statusCode:404,statusMessage:'Pasta nao encontrada'})

  if(input.action==='rename'&&target?.name!==input.previousName)throw createError({statusCode:409,statusMessage:'A pasta foi alterada. Atualize a lista antes de renomear.'})

  const trashed=target?.ancestors.includes('3')||false

  if(input.action==='delete'&&!trashed)throw createError({statusCode:400,statusMessage:'Somente pastas na Lixeira podem ser excluidas definitivamente'})

  if(input.action==='restore'&&!trashed)throw createError({statusCode:400,statusMessage:'A pasta nao esta na Lixeira'})

  if(input.action==='trash'&&trashed)throw createError({statusCode:400,statusMessage:'A pasta ja esta na Lixeira'})

  if(input.action==='rename'&&trashed)throw createError({statusCode:400,statusMessage:'Restaure a pasta antes de renomear'})

  if(input.action==='restore'&&!['1','2'].includes(input.parent!)){
    const destination=current.find(folder=>folder.id===input.parent)
    if(!destination||destination.ancestors.includes('3')||destination.id===input.id||destination.ancestors.includes(input.id))throw createError({statusCode:400,statusMessage:'Escolha uma pasta ativa fora da pasta restaurada'})
  }
  const parent=input.action==='create'?input.id:target?.ancestors.at(-1)||'1'

  if(['create','rename','restore'].includes(input.action)&&current.some(folder=>folder.id!==input.id&&(folder.ancestors.at(-1)||'1')===(input.action==='restore'?input.parent:parent)&&folder.name.toLocaleLowerCase()===(input.action==='restore'?target!.name:input.name).toLocaleLowerCase()))throw createError({statusCode:409,statusMessage:'Ja existe uma pasta com esse nome neste local'})

  if(user.writes.has(key))throw createError({statusCode:409,statusMessage:'Operacao ja iniciada. Atualize a lista antes de repetir.'})

  user.writes.set(key,{state:'pending'})

  try{

    const response=input.action==='create'?await soap(event,'CreateFolderRequest',{folder:{name:input.name,l:input.id,view:'message'}},user.token):await soap(event,'FolderActionRequest',{action:{id:input.id,...(input.action==='rename'?{op:'rename',name:input.name}:input.action==='delete'?{op:'delete'}:{op:'move',l:input.action==='restore'?input.parent:'3'})}},user.token)

    const id=String(input.action==='create'?list<any>(response.folder)[0]?.id:response.action?.id||'')

    if(!/^\d+$/.test(id))throw new Error('Unconfirmed result')

    user.writes.set(key,{state:'done',result:{id,action:input.action,...(input.action==='trash'?{originalParent:target?.ancestors.at(-1)||'1'}:{})}})

    return {id,action:input.action}

  }catch{user.writes.set(key,{state:'unknown'});throw createError({statusCode:502,statusMessage:'Resultado nao confirmado. Atualize as pastas antes de repetir a operacao.'})}

})

