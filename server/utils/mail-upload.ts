import { request } from 'node:https'
import { checkServerIdentity } from 'node:tls'
import { randomBytes } from 'node:crypto'
import { isIP } from 'node:net'
import type { H3Event } from 'h3'
import { uploadId } from './mail-compose'
export async function uploadFiles(event: H3Event, files: { name: string; data: Buffer }[], token: string) {
  const config = useRuntimeConfig(event), url = new URL('/service/upload?fmt=raw,extended', config.carbonioUrl)
  if (url.protocol !== 'https:' || (config.carbonioAddress && !isIP(config.carbonioAddress))) throw new Error('Rota invalida')
  const boundary = `ntl-${randomBytes(24).toString('hex')}`
  const body = Buffer.concat([...files.flatMap(file => [Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="attachment"; filename="${file.name.replace(/["\\\r\n]/g,'_')}"\r\nContent-Type: application/octet-stream\r\n\r\n`), file.data, Buffer.from('\r\n')]), Buffer.from(`--${boundary}--\r\n`)])
  const text = await new Promise<string>((resolve,reject)=>{
    const req = request({ hostname:config.carbonioAddress || url.hostname, port:url.port||443, path:url.pathname+url.search, servername:url.hostname,
      checkServerIdentity:(_host,cert)=>checkServerIdentity(url.hostname,cert), method:'POST', agent:false,
      headers:{ Host:url.host, Cookie:`ZM_AUTH_TOKEN=${encodeURIComponent(token)}`, 'Content-Type':`multipart/form-data; boundary=${boundary}`, 'Content-Length':body.length },
    },res=>{
      const chunks:Buffer[]=[];let size=0
      res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>100000)req.destroy(new Error('Resposta excessiva'));else chunks.push(chunk)})
      res.on('error',reject);res.on('aborted',()=>reject(new Error('Conexao interrompida')))
      res.on('end',()=>{if(res.statusCode!==200)reject(new Error('Upload recusado'));else resolve(Buffer.concat(chunks).toString('utf8'))})
    })
    const timer=setTimeout(()=>req.destroy(new Error('Tempo excedido')),30000)
    req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end(body)
  })
  return uploadId(text)
}
