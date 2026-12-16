import {createError} from 'h3'
import {randomUUID} from 'node:crypto'
import {session,soap,checkOrigin} from '../../utils/carbonio'
import {mailJson} from '../../utils/mail-json'
import {list} from '../../utils/mail-model'
import {prepareCalendarImport,maxCalendarImportBodyBytes} from '../../utils/calendar-import'
import {SESSION_WRITE_LIMIT} from '../../utils/write-ledger'

const writing = new Set<string>()
export default defineEventHandler(async event => {
  checkOrigin(event)
  const user = session(event)
  const body = await mailJson(event,maxCalendarImportBodyBytes)
  let input:ReturnType<typeof prepareCalendarImport>
  try { input = prepareCalendarImport(body?.ics, randomUUID()) }
  catch(error) { throw createError({statusCode:400,statusMessage:(error as Error).message}) }
  if (body?.action === 'preview') return {summary:input.summary,digest:input.digest}
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (body?.action !== 'import' || body.confirmed !== true || body.digest !== input.digest || !name || name.length > 80 || /[\/\\:\x00-\x1f]/.test(name)) {
    throw createError({statusCode:400,statusMessage:'Confira a prévia e informe um nome válido para o novo calendário.'})
  }
  const account = user.email.toLowerCase(), key = 'calendar-import:'+input.digest
  if (writing.has(account) || user.writes.has(key)) throw createError({statusCode:409,statusMessage:'Importação já iniciada. Confira o calendário antes de repetir.'})
  if (user.writes.size >= SESSION_WRITE_LIMIT) throw createError({statusCode:429,statusMessage:'Limite de segurança da sessão atingido.'})
  writing.add(account)
  try {
    const tree = await soap(event,'GetFolderRequest',{folder:{l:'1'}},user.token)
    const root = list<any>(tree.folder).find(folder => String(folder.id) === '1')
    if (!root) throw createError({statusCode:502,statusMessage:'Não foi possível verificar os calendários existentes.'})
    if ([...list<any>(root.folder),...list<any>(root.link)].some(folder => String(folder.name).toLowerCase() === name.toLowerCase())) {
      throw createError({statusCode:409,statusMessage:'Já existe uma pasta ou calendário com esse nome.'})
    }
    user.writes.set(key,{state:'pending'})
    try {
      const created = await soap(event,'CreateFolderRequest',{folder:{l:'1',view:'appointment',name}},user.token)
      const id = String(list<any>(created.folder)[0]?.id ?? '')
      if (!/^\d+$/.test(id)) throw new Error('Calendar not confirmed')
      const imported = await soap(event,'ImportAppointmentsRequest',{l:id,ct:'text/calendar',content:{_content:input.ics}},user.token)
      const result = list<any>(imported.appt)[0] ?? imported
      const count = String(result.ids ?? '').split(',').filter(value => /^\d+(?:-\d+)?$/.test(value)).length
      user.writes.set(key,{state:'done',result:{id,action:'calendar-import'}})
      return {name,count,partial:count !== input.summary.events}
    } catch {
      user.writes.set(key,{state:'unknown'})
      throw createError({statusCode:502,statusMessage:'Resultado não confirmado. Confira se o novo calendário foi criado antes de repetir.'})
    }
  } finally { writing.delete(account) }
})
