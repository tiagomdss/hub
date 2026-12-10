import { getQuery, createError } from 'h3'
import { soap, session } from '../../utils/carbonio'
import { list, messageSummary } from '../../utils/mail-model'
export default defineEventHandler(async event => {
  const user = session(event)
  const { id, offset = '0', folder } = getQuery(event)
  if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof offset !== 'string' || !/^\d{1,7}$/.test(offset)) throw createError({statusCode:400,statusMessage:'Conversa invalida'})
  if(folder!==undefined&&(typeof folder!=='string'||!/^\d{1,12}$/.test(folder)))throw createError({statusCode:400,statusMessage:'Pasta invalida'})
  const response = await soap(event, 'SearchConvRequest', { cid:id, types:'message', query:folder?`inid:${folder}`:'', limit:30, offset:Number(offset), sortBy:'dateDesc', read:0 }, user.token)
  return { messages:list(response.m).map(messageSummary), more:response.more === true || String(response.more) === '1' }
})
