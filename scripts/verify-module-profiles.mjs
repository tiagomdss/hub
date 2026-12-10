import {spawn} from 'node:child_process'
import {createServer,connect} from 'node:net'
import {once} from 'node:events'
import assert from 'node:assert/strict'
async function freePort(){const server=createServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const port=server.address().port;await new Promise(resolve=>server.close(resolve));return port}
async function listening(port){return new Promise(resolve=>{const socket=connect({host:'127.0.0.1',port});socket.once('connect',()=>{socket.destroy();resolve(true)});socket.once('error',()=>{socket.destroy();resolve(false)})})}
for(const [name,chat,calls] of [['core',false,false],['messaging',true,false],['full',true,true],['invalid-dependency',false,true]]){
  const port=await freePort(),socketPort=await freePort(),origin='http://127.0.0.1:'+port
  const child=spawn(process.execPath,['.output/server/index.mjs'],{cwd:new URL('..',import.meta.url),windowsHide:true,stdio:'ignore',env:{...process.env,NODE_ENV:'production',NITRO_HOST:'127.0.0.1',NITRO_PORT:String(port),NUXT_PUBLIC_MODULES_CHAT:String(chat),NUXT_PUBLIC_MODULES_CALLS:String(calls),NUXT_REALTIME_PORT:String(socketPort),NUXT_REALTIME_ORIGIN:origin}})
  try{
    let ready=false
    for(let i=0;i<100;i++){if(child.exitCode!==null)throw new Error('Profile failed to start: '+name);if(await listening(port)){ready=true;break}await new Promise(resolve=>setTimeout(resolve,100))}
    assert.ok(ready,'Startup timeout: '+name)
    const html=await (await fetch(origin)).text()
    assert.equal(html.includes('aria-label="Chat"'),chat,'Chat navigation: '+name)
    for(const path of ['/api/chat','/api/chat/read','/api/chat/delivery','/api/chat/notifications','/api/chat/realtime']){
      const method=path.endsWith('/read')?'POST':'GET'
      const response=await fetch(origin+path,{method,headers:{Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})})
      assert.equal(response.status,chat?401:404,name+': '+path)
    }
    for(const [path,method] of [['/api/chat/call','POST'],['/api/chat/ring','POST'],['/api/chat/calls','GET']]){
      const response=await fetch(origin+path,{method,headers:{Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})})
      assert.equal(response.status,chat&&calls?401:404,name+': '+path)
    }
    for(const path of ['/api/mail/folders','/api/calendar/events','/api/mail/addressbook','/api/hub/profile'])assert.equal((await fetch(origin+path)).status,401,name+': core route remains authenticated '+path)
    assert.equal(await listening(socketPort),chat,'WebSocket lifecycle: '+name)
    console.log('PASS: '+name+' profile; navigation, API guards, core authentication and socket lifecycle.')
  }finally{if(child.exitCode===null){const exited=once(child,'exit');child.kill();await exited}}
}
