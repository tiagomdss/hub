import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const path=join(process.env.LOCALAPPDATA,'HubNTL','livekit','livekit.yaml')
const source=await readFile(path,'utf8')
if(!source.includes('node_ip: 127.0.0.1')||!source.includes('bind_addresses:\n  - 127.0.0.1\n'))throw new Error('Not a local pilot config')
await writeFile(path,source.replace('tcp_port: 7881','tcp_port: 0'))
console.log('Local media TCP fallback disabled. Private keys preserved.')
