// Read-only diagnostic: report capability counts, never credentials or directory records.
import {request} from 'node:https'
import {rootCertificates} from 'node:tls'
import {readFile} from 'node:fs/promises'
const base=new URL(process.env.NUXT_UDM_URL)
if(base.protocol!=='https:'||base.username||base.password)throw new Error('Invalid UDM URL')
if(!base.pathname.endsWith('/'))base.pathname+='/'
const ca=process.env.NUXT_UDM_CA_FILE?[...rootCertificates,await readFile(process.env.NUXT_UDM_CA_FILE,'utf8')]:undefined
async function get(path){return new Promise((resolve,reject)=>{
  const req=request(new URL(path,base),{ca,rejectUnauthorized:true,headers:{Accept:'application/json',Authorization:'Basic '+Buffer.from(process.env.NUXT_UDM_USERNAME+':'+process.env.NUXT_UDM_PASSWORD).toString('base64')}},res=>{
    let size=0;const chunks=[]
    res.on('data',chunk=>{size+=chunk.length;if(size>4_000_000)req.destroy(new Error('Response limit'));else chunks.push(chunk)})
    res.on('error',reject);res.on('end',()=>{let json;try{json=JSON.parse(Buffer.concat(chunks).toString())}catch{}resolve({status:res.statusCode,json})})
  });req.setTimeout(15000,()=>req.destroy(new Error('Timeout')));req.on('error',reject);req.end()
})}
for(const [label,path] of [
  ['user-groups','users/user/?'+new URLSearchParams({filter:'(uid=tiago.martins)',properties:'groups'})],
  ['share-definitions','shares/share/?'+new URLSearchParams({limit:'10'})]
]){
  const {status,json}=await get(path),objects=json?._embedded?.['udm:object']||[]
  const properties=[...new Set(objects.flatMap(object=>Object.keys(object.properties||{})))]
  console.log(JSON.stringify({check:label,status,returned:objects.length,hasNext:!!json?._links?.next,groupCounts:label==='user-groups'?objects.map(object=>Array.isArray(object.properties?.groups)?object.properties.groups.length:0):undefined,permissionPropertyNames:properties.filter(key=>/samba.*(valid|write|read|admin|host|permission)|acl|permission/i.test(key))}))
}
