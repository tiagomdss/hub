import {request} from 'node:https'
import {rootCertificates} from 'node:tls'
import {readFile,writeFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
const base=new URL(process.env.NUXT_UDM_URL)
if(base.protocol!=='https:'||base.username||base.password)throw new Error('Invalid directory URL')
if(!base.pathname.endsWith('/'))base.pathname+='/'
const ca=process.env.NUXT_UDM_CA_FILE?[...rootCertificates,await readFile(process.env.NUXT_UDM_CA_FILE,'utf8')]:undefined
async function get(link){
  const url=new URL(link,base)
  if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname+'users/user/')||url.username||url.password)throw new Error('Unsafe pagination')
  return new Promise((resolve,reject)=>{
    const req=request(url,{ca,rejectUnauthorized:true,headers:{Accept:'application/json',Authorization:'Basic '+Buffer.from(process.env.NUXT_UDM_USERNAME+':'+process.env.NUXT_UDM_PASSWORD).toString('base64')}},res=>{
      const chunks=[];let size=0
      res.on('data',chunk=>{size+=chunk.length;if(size>8_000_000)req.destroy(new Error('Response too large'));else chunks.push(chunk)})
      res.on('error',reject);res.on('end',()=>{if(res.statusCode!==200)return reject(new Error('UDM status '+res.statusCode));try{resolve(JSON.parse(Buffer.concat(chunks).toString()))}catch{reject(new Error('Invalid directory response'))}})
    });req.setTimeout(20000,()=>req.destroy(new Error('Timeout')));req.on('error',reject);req.end()
  })
}
const query=new URLSearchParams({filter:'(objectClass=*)'})
if(process.env.NUXT_UDM_POSITION)query.set('position',process.env.NUXT_UDM_POSITION)
for(const name of ['username','disabled','sambaRID'])query.append('properties',name)
let link='users/user/?'+query,pages=0;const users=[],seen=new Set()
while(link){
  if(seen.has(link)||++pages>50)throw new Error('Incomplete pagination')
  seen.add(link);const page=await get(link),objects=page?._embedded?.['udm:object']||[]
  for(const object of objects){const p=object.properties||{};if(p.username)users.push({username:p.username,disabled:p.disabled,sambaRID:p.sambaRID})}
  const next=page._links?.next;link=(Array.isArray(next)?next[0]?.href:next?.href)||''
}
const python=await readFile('../.codex_tmp/storage-users-readonly.py','utf8')
const remote=spawnSync('ssh',['-F','none','-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','root@172.20.10.51','python3 -'],{input:python,encoding:'utf8',timeout:120000,windowsHide:true,maxBuffer:8_000_000})
if(remote.status!==0)throw new Error('Storage read failed: '+remote.stderr.slice(0,250))
const storage=JSON.parse(remote.stdout)
const storageEntries=storage.localUsers.length
const unknownLocality=storage.localUsers.filter(user=>typeof user.local!=='boolean').length
storage.localUsers=storage.localUsers.filter(user=>user.local===true)
const normalize=name=>String(name).split('\\').pop().split('@')[0].toLowerCase()
const udm=new Map(users.map(user=>[normalize(user.username),user])),ad=new Set(storage.domainUsers.map(normalize)),locals=new Set(storage.localUsers.map(user=>normalize(user.username)))
const matched=[...udm.keys()].filter(name=>ad.has(name)).sort(),onlyUdm=[...udm.keys()].filter(name=>!ad.has(name)).sort(),onlyStorage=[...ad].filter(name=>!udm.has(name)).sort()
const report={checkedAt:new Date().toISOString(),udmScope:process.env.NUXT_UDM_POSITION?'configured position':'whole users/user collection',udmUsers:udm.size,storageDomainUsers:ad.size,matchedCount:matched.length,onlyUdm,onlyStorage,storageCatalogEntries:storageEntries,unknownLocality,storageLocalUserCount:storage.localUsers.length,nonBuiltinLocal:storage.localUsers.filter(user=>!user.builtin).map(user=>user.username),localDomainNameCollisions:[...locals].filter(name=>ad.has(name)).sort(),officialAdmins:['tiago.martins','wagner.calazans'].map(name=>({name,inUdm:udm.has(name),inStorage:ad.has(name),udmRID:udm.get(name)?.sambaRID,storageSID:storage.sidChecks['NTL\\'+name]})),matched}
await writeFile('../.codex_tmp/udm-storage-users-comparison.json',JSON.stringify(report,null,2))
const {matched:omitted,...summary}=report;console.log(JSON.stringify(summary,null,2))
