import { getQuery, createError } from 'h3'
import { soap, session } from '../../utils/carbonio'
import { list, messageSummary, conversationSummary } from '../../utils/mail-model'
import { mailSearch } from '../../utils/mail-search'
export default defineEventHandler(async event => {
  const user = session(event)
  const params = getQuery(event)
  const { folder = '2', offset = '0', q = '', field = 'all' } = params
  if (typeof folder !== 'string' || !/^\d+$/.test(folder) || typeof offset !== 'string' || !/^\d{1,7}$/.test(offset)) throw createError({ statusCode: 400, statusMessage: 'Paginacao invalida' })
  if (typeof q !== 'string' || q.length > 200 || typeof field !== 'string' || !['all', 'from', 'to', 'subject', 'content'].includes(field)) throw createError({ statusCode: 400, statusMessage: 'Pesquisa invalida' })
  const filters: Record<string,string> = {}
  for (const key of ['from','to','subject','content','after','before','unread','attachment']) {
    if (params[key] !== undefined && typeof params[key] !== 'string') throw createError({ statusCode: 400, statusMessage: 'Filtro invalido' })
    if (typeof params[key] === 'string') filters[key] = params[key] as string
  }
  let query: string
  try { query = mailSearch(folder, q, field, filters) } catch (e) { throw createError({ statusCode: 400, statusMessage: e instanceof Error ? e.message : 'Pesquisa invalida' }) }
  if (params.grouped !== undefined && !['0','1'].includes(String(params.grouped))) throw createError({statusCode:400,statusMessage:'Agrupamento invalido'})
  const grouped = params.grouped === '1' && folder !== '6'
  const response = await soap(event, 'SearchRequest', { query, types: grouped ? 'conversation' : 'message', limit: 30, offset: Number(offset), sortBy: 'dateDesc', read: 0, recip: folder === '5' ? 2 : 0 }, user.token)
  return { messages: grouped ? list(response.c).map(conversationSummary) : list(response.m).map(messageSummary), more: response.more === true || String(response.more) === '1' }
})
