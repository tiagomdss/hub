import { request } from 'node:https'
import { checkServerIdentity } from 'node:tls'
import { isIP } from 'node:net'
import { getQuery, createError, setHeader } from 'h3'
import { soap, session } from '../../utils/carbonio'
import { attachments, list } from '../../utils/mail-model'
import { attachmentDisposition, safeImage } from '../../utils/mail-attachments'

export default defineEventHandler(async event => {
  const user = session(event)
  const { id, part, preview } = getQuery(event)
  if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof part !== 'string' || !/^\d+(\.\d+)*$/.test(part) || (preview !== undefined && preview !== '1')) throw createError({ statusCode: 400, statusMessage: 'Anexo invalido' })
  // Confirm ownership and the MIME part against this user's message before fetching bytes.
  const response = await soap(event, 'GetMsgRequest', { m: { id, read: 0, html: 0, max: 1 } }, user.token)
  const file = attachments(list<any>(response.m)[0] || {}).find(f => f.part === part)
  if (!file) throw createError({ statusCode: 404, statusMessage: 'Anexo nao encontrado' })
  const previewTypes = ['image/png','image/jpeg','image/gif','image/webp','text/plain']
  if (preview && !previewTypes.includes(file.type)) throw createError({ statusCode: 415, statusMessage: 'Este formato esta disponivel apenas para download' })
  const limit = preview ? 5_000_000 : 25_000_000
  if (file.size > limit) throw createError({ statusCode: 413, statusMessage: 'Anexo acima do limite deste piloto' })
  const config = useRuntimeConfig(event)
  if (!config.carbonioUrl || (config.carbonioAddress && !isIP(config.carbonioAddress))) throw createError({ statusCode: 503 })
  const url = new URL('/service/home/~/', config.carbonioUrl)
  if (url.protocol !== 'https:') throw createError({ statusCode: 503 })
  url.searchParams.set('id', id); url.searchParams.set('part', part)
  let data: Buffer
  try {
    data = await new Promise<Buffer>((resolve, reject) => {
      const req = request({ hostname: config.carbonioAddress || url.hostname, port: url.port || 443, path: url.pathname + url.search, method: 'GET', agent: false,
        servername: url.hostname, checkServerIdentity: (_host, cert) => checkServerIdentity(url.hostname, cert),
        headers: { Host: url.host, Cookie: `ZM_AUTH_TOKEN=${encodeURIComponent(user.token)}` },
      }, res => {
        if (res.statusCode !== 200) { res.resume(); reject(new Error('Request rejected')); return }
        const chunks: Buffer[] = []; let size = 0
        res.on('data', (chunk: Buffer) => { size += chunk.length; if (size > limit) req.destroy(new Error('Too large')); else chunks.push(chunk) })
        res.on('error', reject); res.on('aborted', () => reject(new Error('Aborted')))
        res.on('end', () => resolve(Buffer.concat(chunks)))
      })
      const deadline = setTimeout(() => req.destroy(new Error('Timeout')), 20_000)
      req.on('close', () => clearTimeout(deadline)); req.on('error', reject); req.end()
    })
  } catch { throw createError({ statusCode: 502, statusMessage: 'Nao foi possivel obter o anexo. Confira o tamanho e tente novamente.' }) }
  if (preview && file.type.startsWith('image/') && !safeImage(file.type, data)) throw createError({ statusCode: 415, statusMessage: 'Imagem nao reconhecida para visualizacao' })
  setHeader(event, 'Content-Type', preview ? file.type : 'application/octet-stream')
  setHeader(event, 'Content-Disposition', attachmentDisposition(file.name, !!preview))
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  setHeader(event, 'Cache-Control', 'no-store')
  setHeader(event, 'Content-Security-Policy', "default-src 'none'; sandbox")
  return data
})
