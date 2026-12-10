import {createError} from 'h3'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {list} from '../../utils/mail-model'
import {buildMailRule,versionOf} from '../../utils/mail-preference-tools'
import {mailJson} from '../../utils/mail-json'
const writing=new WeakSet<object>()
export default defineEventHandler(async event=>{
  checkOrigin(event);const user=session(event),body=await mailJson(event)
  if(body?.confirmed!==true||!['create','toggle'].includes(body.action)||typeof body.version!=='string'||!/^[a-f\d]{64}$/.test(body.version))throw createError({statusCode:400,statusMessage:'Filtro inválido'})
  if(writing.has(user))throw createError({statusCode:409,statusMessage:'Já existe uma gravação em andamento'})
  writing.add(user)
  try{
    const response=await soap(event,'GetFilterRulesRequest',{},user.token),rules=list<any>(response.filterRules?.filterRule)
    if(rules.length>100)throw createError({statusCode:400,statusMessage:'Limite de filtros atingido'})
    if(versionOf(rules)!==body.version)throw createError({statusCode:409,statusMessage:'Os filtros foram alterados. Atualize a lista antes de salvar.'})
    if(body.action==='create'){
      if(typeof body.folder!=='string'||!/^\d+$/.test(body.folder)||['1','3','4','6','14'].includes(body.folder))throw createError({statusCode:400,statusMessage:'Escolha uma pasta pessoal ou Caixa de entrada'})
      const tree=await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token)
      let path=''
      const visit=(items:any[],prefix:string)=>{for(const folder of items){const current=String(folder.id)==='1'?'':`${prefix}/${String(folder.name)}`;if(String(folder.id)===body.folder&&(!folder.view||folder.view==='message'))path=current;visit(list(folder.folder),current)}}
      visit(list(tree.folder),'')
      let rule:ReturnType<typeof buildMailRule>
      try{rule=buildMailRule(body,path)}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Filtro inválido'})}
      if(rules.some(existing=>existing.name===rule.name))throw createError({statusCode:409,statusMessage:'Já existe um filtro com esse nome'})
      rules.push(rule)
    }else{
      if(typeof body.name!=='string'||!body.name.startsWith('Hub · ')||typeof body.active!=='boolean')throw createError({statusCode:400,statusMessage:'Só filtros criados pelo Hub podem ser alterados nesta etapa'})
      const rule=rules.find(rule=>rule.name===body.name)
      if(!rule)throw createError({statusCode:404,statusMessage:'Filtro não encontrado'})
      rule.active=body.active
    }
    await soap(event,'ModifyFilterRulesRequest',{filterRules:{...response.filterRules,filterRule:rules}},user.token)
    return {saved:true}
  }finally{writing.delete(user)}
})
