import {createError} from 'h3'
import {checkOrigin,session,soap} from '../../utils/carbonio'
import {mailJson} from '../../utils/mail-json'
import {senderLists,trustedPref} from '../../utils/mail-senders'

const writing = new Set<string>()
const domain = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
export default defineEventHandler(async event => {
  checkOrigin(event)
  const user = session(event)
  const body = await mailJson(event)
  const kind: unknown = body?.kind
  const action = body?.action
  const value = typeof body?.value === 'string' ? body.value.trim() : ''
  if ((kind !== 'trusted' && kind !== 'allowed' && kind !== 'blocked')
    || (action !== 'add' && action !== 'remove') || !value || value.length > 256 || body?.confirmed !== true) {
    throw createError({statusCode:400,statusMessage:'Solicitação inválida.'})
  }
  const [local, host, extra] = value.split('@')
  const email = !!local && !!host && extra === undefined && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) && domain.test(host)
  if (action === 'add' && !email && !(kind === 'trusted' && domain.test(value))) {
    throw createError({statusCode:400,statusMessage:kind === 'trusted' ? 'Informe um e-mail ou domínio válido.' : 'Informe um e-mail válido.'})
  }
  const key = user.email.toLowerCase()
  if (writing.has(key)) throw createError({statusCode:409,statusMessage:'Já existe uma alteração em andamento.'})
  writing.add(key)
  try {
    const current = await senderLists(event,user.token)
    const entries = current[kind]
    const existing = entries.find(item => item.toLowerCase() === value.toLowerCase())
    if (action === 'add' ? existing : !existing) return current
    if (action === 'add' && kind !== 'trusted') {
      if (entries.length >= 100) throw createError({statusCode:400,statusMessage:'Limite de 100 remetentes atingido.'})
      const other = current[kind === 'allowed' ? 'blocked' : 'allowed']
      if (other.some(item => item.toLowerCase() === value.toLowerCase())) {
        throw createError({statusCode:409,statusMessage:'Remova este endereço da lista oposta antes de adicionar.'})
      }
    }
    if (kind === 'trusted') {
      const next = action === 'add' ? [...entries,value] : entries.filter(item => item !== existing)
      await soap(event,'ModifyPrefsRequest',{pref:(next.length ? next : ['']).map(_content => ({name:trustedPref,_content}))},user.token)
    } else {
      await soap(event,'ModifyWhiteBlackListRequest',{
        [kind === 'allowed' ? 'whiteList' : 'blackList']:{addr:[{op:action === 'add' ? '+' : '-',_content:existing ?? value}]}
      },user.token)
    }
    const updated = await senderLists(event,user.token)
    if (updated[kind].some(item => item.toLowerCase() === value.toLowerCase()) !== (action === 'add')) {
      throw createError({statusCode:502,statusMessage:'O Carbonio não confirmou a alteração. Atualize a lista antes de repetir.'})
    }
    return updated
  } finally { writing.delete(key) }
})
