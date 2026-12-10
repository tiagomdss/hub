import {getQuery,createError} from 'h3'
import {session,soap} from '../../utils/carbonio'
import {list} from '../../utils/mail-model'
import {personalContact} from '../../utils/mail-addressbook'
import {directoryContacts,directoryAccountAllowed} from '../../utils/udm-directory'
export default defineEventHandler(async event=>{
  const user=session(event),query=getQuery(event),q=String(query.q||'').trim(),offset=Number(query.offset||0)
  const group=String(query.group||'email')
  if(!['email','id'].includes(group))throw createError({statusCode:400,statusMessage:'Grupo inválido'})
  if(q.length>100||/[\x00-\x1f]/.test(q)||!Number.isSafeInteger(offset)||offset<0||offset>100000)throw createError({statusCode:400,statusMessage:'Consulta inválida'})
  if(group==='id'){
    if(!directoryAccountAllowed(event,user.email))throw createError({statusCode:403,statusMessage:'O diretório corporativo não está disponível para esta conta'})
    const term=q.toLocaleLowerCase('pt-BR'),all=(await directoryContacts(event)).filter(item=>!term||[item.name,item.email,item.uid,item.department].some(value=>value.toLocaleLowerCase('pt-BR').includes(term)))
    return {contacts:all.slice(offset,offset+50),more:all.length>offset+50,nextOffset:offset+50,source:'udm',directDirectoryConnected:true}
  }
  const contacts:NonNullable<ReturnType<typeof personalContact>>[]=[]
  let cursor=offset,more=false
  // Continue past pages from the other group, without presenting them as editable.
  for(let page=0;page<10;page++){
    const search=await soap(event,'SearchRequest',{types:'contact',query:'inid:7'+(q?' "'+q.replace(/["\\]/g,'\\$&')+'"':''),limit:50,offset:cursor,sortBy:'nameAsc'},user.token)
    const ids=list<any>(search.cn).map(c=>String(c.id)).filter(id=>/^\d+$/.test(id)).slice(0,50)
    more=search.more===true||search.more===1||search.more==='1';cursor+=50
    if(ids.length){const details=await soap(event,'GetContactsRequest',{cn:ids.map(id=>({id}))},user.token);contacts.push(...list<any>(details.cn).map(personalContact).filter((item):item is NonNullable<typeof item>=>!!item&&item.readOnly===(group==='id')))}
    if(contacts.length||!more)break
  }
  return {contacts,more,nextOffset:cursor,source:'email-account',directDirectoryConnected:false}
})
