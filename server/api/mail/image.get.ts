import { request } from 'node:https'
import { checkServerIdentity } from 'node:tls'
import { isIP } from 'node:net'
import { getQuery, createError, setHeader } from 'h3'
import { session } from '../../utils/carbonio'
export default defineEventHandler(async event => {
  const user = session(event)
  const { id, part } = getQuery(event)
  if (typeof id !== 'string' || !/^\d+$/.test(id) || typeof part !== 'string' || !/^\d+(\.\d+)*$/.test(part)) throw createError({ statusCode: 400 })
  const config = useRuntimeConfig(event)
  if (!config.carbonioUrl || (config.carbonioAddress && !isIP(config.carbonioAddress))) throw createError({ statusCode: 503 })
  const url = new URL('/service/home/~/', config.carbonioUrl)
  if (url.protocol !== 'https:') throw createError({ statusCode: 503 })
  url.searchParams.set('id', id); url.searchParams.set('part', part)
  try {
    const result = await new Promise<{ data: Buffer; type: string }>((resolve, reject) => {
      const req = request({ hostname: config.carbonioAddress || url.hostname, port: url.port || 443, servername: url.hostname,
        checkServerIdentity: (_host, cert) => checkServerIdentity(url.hostname, cert), path: url.pathname + url.search, method: 'GET', agent: false,
        headers: { Host: url.host, Cookie: `ZM_AUTH_TOKEN=${encodeURIComponent(user.token)}` },
      }, res => {
        const type = String(res.headers['content-type'] || '').split(';')[0]!
        if (res.statusCode !== 200 || !['image/png','image/jpeg','image/gif','image/webp'].includes(type)) { res.resume(); reject(new Error('Not a raster image')); return }
        let size = 0
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => { size += chunk.length; if (size > 5_000_000) req.destroy(new Error('Too large')); else chunks.push(chunk) })
        res.on('error', reject)
        res.on('end', () => resolve({ data: Buffer.concat(chunks), type }))
      })
      const deadline = setTimeout(() => req.destroy(new Error('Timeout')), 15_000)
      req.on('close', () => clearTimeout(deadline)); req.on('error', reject); req.end()
    })
    setHeader(event, 'Content-Type', result.type)
    setHeader(event, 'X-Content-Type-Options', 'nosniff')
    setHeader(event, 'Content-Security-Policy', "default-src 'none'; sandbox")
    return result.data
  } catch { throw createError({ statusCode: 502, statusMessage: 'Imagem indisponivel' }) }
})
