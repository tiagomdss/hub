import {createServer,type IncomingMessage} from 'node:http'
import {Socket} from 'node:net'
import {WebSocketServer,WebSocket} from 'ws'
export class ChatBudget {
  private items=new Map<string,{count:number;until:number}>()
  accept(key:string,limit:number,windowMs=60000,now=Date.now()){
    for(const [id,item] of this.items)if(item.until<=now)this.items.delete(id)
    let item=this.items.get(key)
    if(!item){if(this.items.size>=2000)return false;item={count:0,until:now+windowMs};this.items.set(key,item)}
    return ++item.count<=limit
  }
}
export type ChatSignal={type:'changed';room:string}
type Identity={id:string;valid:()=>boolean}
type Options={port:number;origin:string;authorize:(req:IncomingMessage)=>Promise<Identity>;audit?:(reason:string)=>void;heartbeatMs?:number;lifetimeMs?:number}
export async function createChatRealtime(options:Options){
  const origin=new URL(options.origin)
  if(origin.origin!==options.origin||origin.protocol!=='https:'&&!(origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname)))throw new Error('HTTPS origin required outside local development')
  const server=createServer((_req,res)=>{res.writeHead(404,{'Cache-Control':'no-store'});res.end()})
  const wss=new WebSocketServer({noServer:true,maxPayload:128,perMessageDeflate:false,clientTracking:true})
  const peers=new Map<WebSocket,{actor:Identity;alive:boolean;expires:number}>(),budget=new ChatBudget()
  const reject=(socket:any,status:number)=>{socket.end(`HTTP/1.1 ${status} Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`)}
  function valid(ws:WebSocket){const item=peers.get(ws);if(!item)return false;if(!item.actor.valid()){ws.close(4001,'Session expired');return false}if(item.expires<=Date.now()){ws.close(4000,'Refresh authorization');return false}return true}
  function revalidate(){for(const ws of peers.keys())valid(ws)}
  server.on('upgrade',(req,socket,head)=>{
    if(!(socket instanceof Socket)){socket.destroy();return}
    socket.on('error',()=>{})
    void (async()=>{
      const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'')
      if(!budget.accept('global-upgrades',600)||!budget.accept('ip:'+req.socket.remoteAddress,local?600:60)||wss.clients.size>=300){reject(socket,429);return}
      if(req.url!=='/chat'||req.headers.origin!==options.origin){options.audit?.('origin_or_path_denied');reject(socket,403);return}
      socket.setTimeout(10000,()=>socket.destroy())
      let actor:Identity
      try{actor=await options.authorize(req)}catch{options.audit?.('authentication_denied');reject(socket,401);return}
      if(socket.destroyed)return
      if(!actor.valid()||!budget.accept('connect:'+actor.id,15)||[...peers.values()].filter(p=>p.actor.id===actor.id).length>=3){reject(socket,429);return}
      socket.setTimeout(0)
      wss.handleUpgrade(req,socket,head,ws=>{
        peers.set(ws,{actor,alive:true,expires:Date.now()+(options.lifetimeMs??300000)})
        ws.on('error',()=>{})
        ws.on('close',()=>peers.delete(ws))
        ws.on('pong',()=>{const item=peers.get(ws);if(item)item.alive=true})
        ws.on('ping',()=>{if(!budget.accept('frame:'+actor.id,30)){options.audit?.('frame_rate_denied');ws.close(1008,'Rate limit')}})
        ws.on('message',(data,binary)=>{
          if(!valid(ws))return
          if(!budget.accept('frame:'+actor.id,30)){options.audit?.('frame_rate_denied');ws.close(1008,'Rate limit');return}
          if(binary||data.toString()!=='{"type":"ping"}'){options.audit?.('command_denied');ws.close(1008,'Invalid command');return}
          ws.send('{"type":"pong"}')
        })
        // This connection is server-directed only: no client may choose a user or subscribe to a room.
        ws.send('{"type":"ready"}')
      })
    })().catch(()=>reject(socket,503))
  })
  const heartbeat=setInterval(()=>{for(const [ws,item] of peers){if(!valid(ws))continue;if(!item.alive){ws.terminate();continue}item.alive=false;ws.ping()}},options.heartbeatMs??20000)
  heartbeat.unref()
  await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(options.port,'127.0.0.1',()=>resolve())})
  return {
    port:(server.address() as {port:number}).port,
    revalidate,
    publish(users:string[],event:ChatSignal){const recipients=new Set(users);for(const [ws,item] of peers){if(!recipients.has(item.actor.id)||!valid(ws)||ws.readyState!==WebSocket.OPEN)continue;if(ws.bufferedAmount>65536){ws.close(1013,'Slow client');continue}ws.send(JSON.stringify(event))}},
    async close(){clearInterval(heartbeat);for(const ws of peers.keys())ws.terminate();await new Promise<void>(resolve=>wss.close(()=>resolve()));await new Promise<void>(resolve=>server.close(()=>resolve()))},
  }
}
