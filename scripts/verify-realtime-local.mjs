import {WebSocket} from 'ws'
import assert from 'node:assert/strict'
async function denied(origin){return new Promise((resolve,reject)=>{
  const ws=new WebSocket('ws://127.0.0.1:8773/chat',{origin}),timer=setTimeout(()=>{ws.terminate();reject(new Error('Handshake timeout'))},5000)
  let finished=false
  ws.on('unexpected-response',(_req,response)=>{finished=true;clearTimeout(timer);response.resume();resolve(response.statusCode);ws.terminate()})
  ws.on('error',error=>{if(!finished){clearTimeout(timer);reject(error)}})
  ws.on('open',()=>{clearTimeout(timer);ws.terminate();reject(new Error('Unauthenticated upgrade accepted'))})
})}
assert.equal(await denied('https://evil.example'),403)
assert.equal(await denied('http://127.0.0.1:8772'),401)
assert.equal((await fetch('http://127.0.0.1:8772/api/chat/realtime')).status,401)
console.log('PASS: actual Hub runtime rejects cross-origin socket upgrades, unauthenticated upgrades and unauthenticated bootstrap. No account credentials used.')
