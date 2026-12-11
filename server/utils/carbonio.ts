import { createHash, randomBytes } from 'node:crypto'
import { request } from 'node:https'
import { checkServerIdentity } from 'node:tls'
import { isIP } from 'node:net'
import {preferencesJson} from './soap-preferences'
import {sessionRevoked} from './session-events'
import {WriteLedger} from './write-ledger'
import { createError, getCookie, setCookie, deleteCookie, getHeader, getRequestURL, type H3Event } from 'h3'
type Session = { token: string; email: string; expires: number; writes: Map<string, { state: 'pending' | 'done' | 'unknown'; result?: { id: string; action: string; originalParent?: string } }> }
const sessions = new Map<string, Session>()
const attempts = new Map<string, { count: number; until: number }>()
const cookie = 'ntl_mail_session'
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
export function checkOrigin(event: H3Event) {
  const origin = useRuntimeConfig(event).pilot?.publicOrigin || getRequestURL(event).origin
  if (getHeader(event, 'origin') !== origin) throw createError({ statusCode: 403, statusMessage: 'Origem nao permitida' })
}
export function rateLimit(key: string) {
  const now = Date.now()
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k)
  const hashed = digest(key.toLowerCase())
  const item = attempts.get(hashed) || { count: 0, until: now + 900_000 }
  if (++item.count > 5) throw createError({ statusCode: 429, statusMessage: 'Aguarde 15 minutos antes de tentar novamente' })
  attempts.set(hashed, item)
}
export async function soap(event: H3Event, operation: string, payload: Record<string, unknown>, token?: string) {
  const accountOperations = ['AuthRequest','GetInfoRequest','GetSignaturesRequest','GetPrefsRequest','CreateSignatureRequest','ModifySignatureRequest','DeleteSignatureRequest','ModifyPrefsRequest','GetWhiteBlackListRequest','ModifyWhiteBlackListRequest']
  const allowed = [...accountOperations, 'ImportAppointmentsRequest','GetAppointmentRequest','CreateAppointmentRequest','ModifyAppointmentRequest','CancelAppointmentRequest','ItemActionRequest','SendInviteReplyRequest', 'GetContactsRequest','CreateContactRequest','ModifyContactRequest','GetFilterRulesRequest', 'ModifyFilterRulesRequest', 'CreateFolderRequest', 'FolderActionRequest', 'AutoCompleteRequest', 'MsgActionRequest', 'GetFolderRequest', 'SearchRequest', 'SearchConvRequest', 'GetMsgRequest', 'SendMsgRequest', 'SaveDraftRequest']
  if (!allowed.includes(operation)) throw createError({ statusCode: 403, statusMessage: 'Operacao bloqueada' })
  const config = useRuntimeConfig(event)
  const configured = config.carbonioUrl
  if (!configured) throw createError({ statusCode: 503, statusMessage: 'Serviço de e-mail ainda não configurado' })
  const endpoint = new URL('/service/soap', configured)
  if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw createError({ statusCode: 503, statusMessage: 'Configuracao HTTPS invalida' })
  const ns = accountOperations.includes(operation) ? 'urn:zimbraAccount' : 'urn:zimbraMail'
  let result: any
  try {
    const address = config.carbonioAddress
    if (address && !isIP(address)) throw new Error('Invalid internal route')
    const encoded=operation==='ModifyPrefsRequest'?preferencesJson(payload):payload
    const body = JSON.stringify({ Header: { context: { _jsns: 'urn:zimbra', ...(token ? { authToken: { _content: token } } : {}) } }, Body: { [operation]: { _jsns: ns, ...encoded } }, _jsns: 'urn:zimbraSoap' })
    result = await new Promise((resolve, reject) => {
      // Routing may use a private IP, but certificate identity is ALWAYS the URL host.
      const req = request({ hostname: address || endpoint.hostname, port: endpoint.port || 443, path: endpoint.pathname,
        servername: endpoint.hostname, checkServerIdentity: (_hostname, cert) => checkServerIdentity(endpoint.hostname, cert),
        method: 'POST', agent: false, headers: { Host: endpoint.host, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      }, response => {
        const chunks: Buffer[] = []
        let bytes = 0
        response.on('data', (chunk: Buffer) => {
          bytes += chunk.length
          if (bytes > 4_000_000) { req.destroy(new Error('Response too large')); return }
          chunks.push(chunk)
        })
        response.on('error', reject)
        response.on('end', () => {
          try {
            const parsed=JSON.parse(Buffer.concat(chunks).toString('utf8'))
            if ((!response.statusCode || response.statusCode < 200 || response.statusCode >= 300)&&!(operation==='ModifyPrefsRequest'&&parsed?.Body?.Fault)) { reject(new Error('Upstream rejected request')); return }
            resolve(parsed)
          } catch { reject(new Error('Invalid response')) }
        })
      })
      const deadline = setTimeout(() => req.destroy(new Error('Request timed out')), 15_000)
      req.on('close', () => clearTimeout(deadline))
      req.on('error', reject)
      req.end(body)
    })
  } catch {
    // Never propagate upstream bodies, tokens, credentials or transport details.
    throw createError({ statusCode: operation === 'AuthRequest' ? 401 : 502, statusMessage: operation === 'AuthRequest' ? 'Nao foi possivel autenticar. Confira os dados ou a disponibilidade do servico.' : 'Nao foi possivel consultar o serviço de e-mail' })
  }
  if(result?.Body?.Fault&&operation==='ModifyPrefsRequest'){
    const raw=result.Body.Fault.Detail?.Error,detail=Array.isArray(raw)?raw[0]:raw
    const code=String(detail?.Code||'')
    const permission=['service.PERM_DENIED','account.MODIFY_ATTRS','account.DOMAIN_NOT_EMPTY'].includes(code)
    throw createError({statusCode:permission?403:422,statusMessage:permission?'O servidor não permite alterar esta configuração com sua conta. Consulte a política de encaminhamento.':'O servidor recusou a configuração. Verifique os destinatários e se o encaminhamento está permitido.',data:{preferencesRejected:true}})
  }
  if (result?.Body?.Fault) throw createError({ statusCode: ['SendMsgRequest','SaveDraftRequest'].includes(operation) ? 422 : 401, statusMessage: 'Operacao recusada pelo serviço de e-mail' })
  const response = result?.Body?.[operation.replace('Request', 'Response')]
  if (!response) throw createError({ statusCode: 502, statusMessage: 'Resposta inesperada do serviço de e-mail' })
  return response
}
export function session(event: H3Event): Session {
  const now = Date.now()
  for (const [key, item] of sessions) if (item.expires <= now) sessions.delete(key)
  const id = getCookie(event, cookie)
  const value = id ? sessions.get(digest(id)) : undefined
  if (!value) throw createError({ statusCode: 401, statusMessage: 'Conecte sua caixa de correio' })
  return value
}
export function connect(event: H3Event, email: string, token: string, lifetime: number) {
  disconnect(event)
  const id = randomBytes(32).toString('hex')
  const ttl = Math.min(Number.isFinite(lifetime) && lifetime > 0 ? lifetime : 3_600_000, 3_600_000)
  sessions.set(digest(id), { email, token, expires: Date.now() + ttl, writes: new WriteLedger() })
  setCookie(event, cookie, id, { httpOnly: true, sameSite: 'strict', secure: !!useRuntimeConfig(event).pilot?.publicOrigin || getRequestURL(event).protocol === 'https:', path: '/', maxAge: Math.floor(ttl / 1000) })
}
export function disconnect(event: H3Event) {
  const id = getCookie(event, cookie)
  if (id) sessions.delete(digest(id))
  sessionRevoked()
  deleteCookie(event, cookie, { path: '/' })
}
