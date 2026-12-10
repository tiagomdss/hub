import {getQuery,createError} from 'h3'
import {session,soap} from '../../utils/carbonio'
import {calendarFolders,calendarInstances,calendarRange} from '../../utils/hub-calendar'
export default defineEventHandler(async event=>{
  const user=session(event),query=getQuery(event)
  let range:ReturnType<typeof calendarRange>
  try{range=calendarRange(query.start,query.end)}catch(e){throw createError({statusCode:400,statusMessage:e instanceof Error?e.message:'Período inválido'})}
  const calendars=calendarFolders(await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token))
  if(!calendars.length)return {calendars,events:[],truncated:false}
  if(calendars.length>100)throw createError({statusCode:422,statusMessage:'Muitos calendários para consultar de uma vez'})
  const events:ReturnType<typeof calendarInstances>=[]
  let more=false
  for(let offset=0;offset<1000;offset+=200){
    const result=await soap(event,'SearchRequest',{types:'appointment',query:'('+calendars.map(c=>'inid:'+c.id).join(' OR ')+')',calExpandInstStart:range.start,calExpandInstEnd:range.end,limit:200,offset,sortBy:'none',read:0},user.token)
    events.push(...calendarInstances(result,range.start,range.end));more=result.more===true||String(result.more)==='1'
    if(!more)break
  }
  const unique=[...new Map(events.map(item=>[item.key,item])).values()]
  return {calendars,events:unique,truncated:more}
})
