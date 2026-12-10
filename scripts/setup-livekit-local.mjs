import {mkdir,readFile,writeFile,access} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash,randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {connect} from 'node:net'
const root=join(process.env.LOCALAPPDATA,'HubNTL','livekit'),envFile=resolve(import.meta.dirname,'../.env')
const env=await readFile(envFile,'utf8')
if(/^NUXT_LIVEKIT_/m.test(env))throw new Error('LiveKit already configured. Preserve existing settings.')
await mkdir(root,{recursive:true})
const protectedAcl=spawnSync('icacls.exe',[root,'/inheritance:r','/grant:r',`${process.env.USERDOMAIN}\\${process.env.USERNAME}:(OI)(CI)F`,'*S-1-5-18:(OI)(CI)F','*S-1-5-32-544:(OI)(CI)F'],{windowsHide:true,encoding:'utf8'})
if(protectedAcl.status!==0)throw new Error('Cannot protect local LiveKit directory')
try{await access(join(root,'livekit.yaml'));throw new Error('Existing media configuration; refusing overwrite')}catch(e){if(e.code!=='ENOENT')throw e}
for(const port of [7880,7881])await new Promise((resolve,reject)=>{const socket=connect({host:'127.0.0.1',port});socket.on('connect',()=>{socket.destroy();reject(new Error('Local media port already in use'))});socket.on('error',e=>{socket.destroy();e.code==='ECONNREFUSED'?resolve():reject(e)})})
const version='1.13.10',asset=`livekit_${version}_windows_amd64.zip`,base=`https://github.com/livekit/livekit/releases/download/v${version}/`
const download=await fetch(base+asset,{signal:AbortSignal.timeout(120000)}),checks=await fetch(base+'checksums.txt',{signal:AbortSignal.timeout(30000)})
if(!download.ok||!checks.ok)throw new Error('Official release download failed')
const bytes=Buffer.from(await download.arrayBuffer()),line=(await checks.text()).split('\n').find(line=>line.trim().endsWith(asset))
if(!line||createHash('sha256').update(bytes).digest('hex')!==line.trim().split(/\s+/)[0])throw new Error('Release checksum mismatch')
const archive=join(root,asset),bin=join(root,'bin');await writeFile(archive,bytes)
const quote=value=>"'"+value.replaceAll("'","''")+"'"
const unpack=spawnSync('powershell.exe',['-NoProfile','-Command',`Expand-Archive -LiteralPath ${quote(archive)} -DestinationPath ${quote(bin)}`],{windowsHide:true,encoding:'utf8'})
if(unpack.status!==0)throw new Error('Cannot extract release')
const server=join(bin,'livekit-server.exe');await access(server)
const apiKey='hub_'+randomBytes(12).toString('hex'),secret=randomBytes(32).toString('hex'),config=join(root,'livekit.yaml')
await writeFile(config,`port: 7880\nbind_addresses:\n  - 127.0.0.1\nrtc:\n  tcp_port: 0\n  udp_port: 7882\n  node_ip: 127.0.0.1\n  use_external_ip: false\n  enable_loopback_candidate: true\n  ips:\n    includes:\n      - 127.0.0.0/8\nkeys:\n  ${apiKey}: ${secret}\nlogging:\n  level: warn\nroom:\n  max_participants: 30\n  departure_timeout: 10\n`,{flag:'wx'})
await writeFile(envFile,env+`\n# Private local media server; no production or Nextcloud connection.\nNUXT_LIVEKIT_URL=ws://127.0.0.1:7880\nNUXT_LIVEKIT_API_KEY=${apiKey}\nNUXT_LIVEKIT_API_SECRET=${secret}\n`)
const start=join(root,'start.ps1')
await writeFile(start,`$ErrorActionPreference='Stop'\n$client=New-Object System.Net.Sockets.TcpClient\ntry{$client.Connect('127.0.0.1',7880);exit} catch{} finally{$client.Dispose()}\nStart-Process -FilePath ${quote(server)} -ArgumentList @('--config',${quote(config)}) -WindowStyle Hidden -RedirectStandardOutput ${quote(join(root,'stdout.log'))} -RedirectStandardError ${quote(join(root,'stderr.log'))}\n`,{flag:'wx'})
const launch=spawnSync(process.execPath,[resolve(import.meta.dirname,'start-livekit-local.mjs')],{windowsHide:true,encoding:'utf8'})
if(launch.status!==0)throw new Error('Cannot start local media server; inspect private logs')
console.log('LiveKit '+version+' installed with verified SHA-256. Random private keys configured. Loopback-only pilot; restart Nuxt to load .env. No firewall or startup registration changes.')
