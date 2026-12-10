import {readFile} from 'node:fs/promises'
const key=(await readFile('.data/office-local/compose.env','utf8')).match(/^BRIDGE_API_KEY=(.+)$/m)?.[1]?.trim()
const response=await fetch('http://127.0.0.1:8782/internal/status',{headers:{Authorization:'Bearer '+key}})
if(!response.ok)throw Error('Local status failed')
const status=await response.json()
console.log(JSON.stringify({engines:status.engines,documents:status.documents.length}))
for(const engine of ['collabora']){
  if(!status.engines[engine])continue
  const created=await fetch('http://127.0.0.1:8782/internal/session',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({engine,document:engine+'-documento.docx',user:'tiago.martins@ntl.com.br'})})
  if(!created.ok)throw Error(engine+' launch failed '+created.status)
  const {url}=await created.json(),page=await fetch(url),text=await page.text()
  if(!page.ok)throw Error(engine+' editor page failed '+page.status)
  if(engine==='onlyoffice'&&!text.includes('DocsAPI.DocEditor'))throw Error('Missing local ONLYOFFICE configuration')
  if(engine==='collabora'&&!text.includes('WOPISrc'))throw Error('Missing local Collabora form')
  console.log(JSON.stringify({engine,sessionPage:'passed',serverStatus:page.status}))
  if(engine==='collabora'){
    const token=new URL(url).pathname.split('/').pop()
    const endpoint='http://127.0.0.1:8782/wopi/files/collabora-documento.docx?access_token='+token
    const contents='http://127.0.0.1:8782/wopi/files/collabora-documento.docx/contents?access_token='+token
    const metadata=await fetch(endpoint)
    if(!metadata.ok||!(await metadata.json()).UserCanWrite)throw Error('WOPI metadata failed')
    const original=await fetch(contents)
    if(!original.ok)throw Error('WOPI content failed')
    const bytes=await original.arrayBuffer(),lock='verify-'+Date.now()
    const locked=await fetch(endpoint,{method:'POST',headers:{'X-WOPI-Override':'LOCK','X-WOPI-Lock':lock}})
    if(!locked.ok)throw Error('WOPI lock failed')
    try{
      const denied=await fetch(contents,{method:'POST',headers:{'X-WOPI-Lock':'wrong-lock'},body:bytes})
      if(denied.status!==409)throw Error('WOPI accepted invalid lock')
      // An unchanged save exercises PutFile without modifying the example.
      const saved=await fetch(contents,{method:'POST',headers:{'X-WOPI-Lock':lock},body:bytes})
      if(!saved.ok||!saved.headers.get('X-WOPI-ItemVersion'))throw Error('WOPI unchanged save failed')
    }finally{
      const unlocked=await fetch(endpoint,{method:'POST',headers:{'X-WOPI-Override':'UNLOCK','X-WOPI-Lock':lock}})
      if(!unlocked.ok)throw Error('WOPI unlock failed')
    }
    console.log(JSON.stringify({engine,wopiMetadata:'passed',lockProtection:'passed',unchangedSave:'passed'}))
  }
}
