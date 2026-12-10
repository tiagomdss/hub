import {readFile,writeFile,mkdir,rename,readdir,rm,rmdir} from 'node:fs/promises'
import {resolve,join,relative} from 'node:path'
import {randomUUID} from 'node:crypto'
const root=resolve('.data/office-local'),name='local-'+randomUUID()+'.docx',documents=join(root,'documents'),catalog=join(root,'catalog'),versions=join(documents,'.versions',name)
const tiago='tiago.martins@ntl.com.br',wagner='wagner.calazans@ntl.com.br'
const key=(await readFile(join(root,'compose.env'),'utf8')).match(/^BRIDGE_API_KEY=(.+)$/m)?.[1]?.trim()
const fixture=await readFile(join(documents,'collabora-documento.docx'))
await mkdir(catalog,{recursive:true})
const metadata={name:'Validação descartável.docx',owner:tiago,grants:[{email:wagner,role:'read'}]}
async function policy(){const temp=join(catalog,name+'.tmp');await writeFile(temp,JSON.stringify(metadata));await rename(temp,join(catalog,name+'.json'))}
async function session(user){const response=await fetch('http://127.0.0.1:8782/internal/session',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({engine:'collabora',document:name,user})});if(!response.ok)throw Error('Local session failed '+response.status);const data=await response.json();return new URL(data.url).pathname.split('/').pop()}
const endpoint=token=>'http://127.0.0.1:8782/wopi/files/'+name+'?access_token='+token
const contents=token=>'http://127.0.0.1:8782/wopi/files/'+name+'/contents?access_token='+token
const check=(value,message)=>{if(!value)throw Error(message)}
await writeFile(join(documents,name),fixture,{flag:'wx'});await policy()
try{
  const writer=await session(tiago),reader=await session(wagner)
  let response=await fetch(endpoint(reader));check(response.ok,'Reader metadata failed');check((await response.json()).UserCanWrite===false,'Reader unexpectedly writable')
  response=await fetch(contents(reader),{method:'POST',body:fixture});check(response.status===403,'Read-only save not blocked')
  response=await fetch(endpoint(writer),{method:'POST',headers:{'X-WOPI-Override':'LOCK','X-WOPI-Lock':'local-verification'}});check(response.ok,'Writer lock failed')
  for(let i=1;i<=3;i++){
    const changed=Buffer.concat([fixture,Buffer.from('\nlocal-verification-'+i)])
    response=await fetch(contents(writer),{method:'POST',headers:{'X-WOPI-Lock':'local-verification'},body:changed});check(response.ok,'Writer save failed '+response.status)
    check((await readFile(join(documents,name))).equals(changed),'Saved bytes mismatch')
  }
  check((await readdir(versions)).length===2,'Version retention failed')
  metadata.grants=[];await policy()
  response=await fetch(contents(reader));check(response.status===403,'Revocation not enforced on existing token')
  metadata.deletedAt=new Date().toISOString();await policy()
  response=await fetch(contents(writer));check(response.status===403,'Trash did not revoke editor access')
  console.log(JSON.stringify({readOnly:'passed',saveToLocalDisk:'passed',twoVersions:'passed',tokenRevocation:'passed',trashRevocation:'passed'}))
}finally{
  // All cleanup targets are generated leaves inside this test's local root.
  const leaves=[join(documents,name),join(catalog,name+'.json'),join(catalog,name+'.tmp')]
  for(const path of leaves){if(relative(root,path).startsWith('..'))throw Error('Unsafe cleanup target');await rm(path,{force:true})}
  try{for(const version of await readdir(versions)){if(!/^\d{13}-[a-f0-9]{64}$/.test(version))throw Error('Unexpected version');await rm(join(versions,version))}await rmdir(versions)}catch(error){if(error.code!=='ENOENT')throw error}
}
