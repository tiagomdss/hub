import {createError} from 'h3'
import {checkOrigin,session,soap} from '../../utils/carbonio'
import {mailJson} from '../../utils/mail-json'
import {calendarFolders} from '../../utils/hub-calendar'

export default defineEventHandler(async event=>{
  checkOrigin(event)
  const user=session(event), body=await mailJson(event,4096)
  const id=body?.id, name=typeof body?.name==='string'?body.name.trim():'', rgb=body?.color
  if(typeof id!=='string'||!/^\d{1,12}$/.test(id)||!name||name.length>80||/[\/\\:\x00-\x1f]/.test(name)
    ||(rgb!==undefined&&(typeof rgb!=='string'||!/^#[a-f\d]{6}$/i.test(rgb)))) {
    throw createError({statusCode:400,statusMessage:'Nome ou cor de calendário inválidos.'})
  }
  const read=async()=>calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token)).find(folder=>folder.id===id)
  const current=await read()
  if(!current)throw createError({statusCode:404,statusMessage:'Calendário pessoal não encontrado.'})
  if(Number(id)<256&&name!==current.name)throw createError({statusCode:400,statusMessage:'O calendário padrão não pode ser renomeado aqui.'})
  try{
    if(name!==current.name)await soap(event,'FolderActionRequest',{action:{id,op:'rename',name}},user.token)
    if(rgb&&rgb!==current.color)await soap(event,'FolderActionRequest',{action:{id,op:'color',rgb}},user.token)
    const updated=await read()
    if(!updated||updated.name!==name||(rgb&&updated.color!==rgb.toLowerCase()))throw new Error('Unconfirmed calendar settings')
    return updated
  }catch{
    throw createError({statusCode:502,statusMessage:'Alteração não confirmada ou parcial. Atualize o calendário antes de repetir.'})
  }
})
