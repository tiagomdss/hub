import {readFile} from 'node:fs/promises'
import {openSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {connect} from 'node:net'
try{process.loadEnvFile(new URL('../.env',import.meta.url))}catch(error){if(error.code!=='ENOENT')throw error}
if(process.env.NUXT_PUBLIC_MODULES_CHAT!=='true'||process.env.NUXT_PUBLIC_MODULES_CALLS!=='true'){
  console.log('Calls disabled in this installation; LiveKit was not started.')
  process.exit(0)
}
const root=join(process.env.LOCALAPPDATA,'HubNTL','livekit'),config=join(root,'livekit.yaml')
const text=await readFile(config,'utf8')
if(!text.includes('tcp_port: 0')||!text.includes('bind_addresses:\n  - 127.0.0.1\n')||!text.includes('node_ip: 127.0.0.1'))throw new Error('Loopback-only media configuration required')
const listening=await new Promise((resolve,reject)=>{const socket=connect({host:'127.0.0.1',port:7880});socket.on('connect',()=>{socket.destroy();resolve(true)});socket.on('error',e=>{socket.destroy();e.code==='ECONNREFUSED'?resolve(false):reject(e)})})
if(listening){console.log('Local media port already listening; no additional process started.');process.exit(0)}
const out=openSync(join(root,'stdout.log'),'a'),err=openSync(join(root,'stderr.log'),'a')
const child=spawn(join(root,'bin','livekit-server.exe'),['--config',config],{detached:true,windowsHide:true,stdio:['ignore',out,err]})
child.unref();closeSync(out);closeSync(err)
console.log('Local LiveKit process started with private logs. No firewall changes.')
