import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {AccessToken,RoomServiceClient} from 'livekit-server-sdk'
const url=process.env.NUXT_LIVEKIT_URL,key=process.env.NUXT_LIVEKIT_API_KEY,secret=process.env.NUXT_LIVEKIT_API_SECRET
if(url!=='ws://127.0.0.1:7880'||!key||secret?.length<32)throw new Error('Local media configuration required')
const name='hub-browser-synthetic-'+randomUUID(),service=new RoomServiceClient('http://127.0.0.1:7880',key,secret)
const page=await readFile(new URL('./verify-livekit-browser.html',import.meta.url),'utf8')
const sdk=await readFile(new URL('../node_modules/livekit-client/dist/livekit-client.umd.js',import.meta.url))
const tokens=[]
for(let i=0;i<2;i++){const token=new AccessToken(key,secret,{identity:randomUUID(),ttl:120});token.addGrant({roomJoin:true,room:name,canPublish:true,canSubscribe:true,canPublishData:false});tokens.push(await token.toJwt())}
const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ws://127.0.0.1:7880 http://127.0.0.1:7880; media-src blob:; base-uri 'none'; frame-ancestors 'none'")
  if(req.headers.host!=='127.0.0.1:8879'){res.writeHead(403);res.end();return}
  if(req.url==='/sdk.js'){res.setHeader('Content-Type','application/javascript');res.end(sdk);return}
  if(req.url!=='/'){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page.replace('/*CONFIG*/',`const config=${JSON.stringify({url,tokens})}`))
})
let stopping=false
async function stop(){if(stopping)return;stopping=true;clearTimeout(deadline);server.closeAllConnections();server.close();await service.deleteRoom(name).catch(()=>{});console.log('Synthetic browser test cleaned up.');process.exit(0)}
const deadline=setTimeout(()=>void stop(),120000)
process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop())
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(8879,'127.0.0.1',resolve)})
console.log('Synthetic browser validation: http://127.0.0.1:8879/ (120-second lifetime, local-only, no physical devices).')
