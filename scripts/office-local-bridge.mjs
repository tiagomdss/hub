import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes,randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto'
import {readdir,readFile,writeFile,rename,copyFile,mkdir,stat,rm} from 'node:fs/promises'
import {join} from 'node:path'
const root='/documents',sessions=new Map(),active=new Map(),locks=new Map(),busy=new Set()
const secret=process.env.ONLYOFFICE_JWT_SECRET,apiKey=process.env.BRIDGE_API_KEY
if(!secret||!apiKey)throw new Error('Local secrets missing')
const sha=data=>createHash('sha256').update(data).digest('hex')
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const html=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))
const failure=(status,message)=>Object.assign(new Error(message),{status})
const validName=name=>typeof name==='string'&&/^[a-zA-Z0-9_-]+\.(docx|xlsx|pptx)$/.test(name)
const pathFor=name=>{if(!validName(name))throw failure(400,'Documento local inválido.');return join(root,name)}
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
async function body(req,limit=25_000_000){let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>limit)throw failure(413,'Arquivo acima de 25 MB.');chunks.push(chunk)}return Buffer.concat(chunks)}
async function fetchBytes(url,limit=25_000_000){const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000)});if(!response.ok)throw failure(502,'Serviço local indisponível.');let size=0;const chunks=[];for await(const chunk of response.body){size+=chunk.length;if(size>limit)throw failure(413,'Resposta acima do limite.');chunks.push(Buffer.from(chunk))}return Buffer.concat(chunks)}
function jwt(data){const header=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),payload=Buffer.from(JSON.stringify(data)).toString('base64url'),value=header+'.'+payload;return value+'.'+createHmac('sha256',secret).update(value).digest('base64url')}
function verifiedJwt(token){try{const [h,p,s]=token.split('.');if(JSON.parse(Buffer.from(h,'base64url')).alg!=='HS256'||!equal(createHmac('sha256',secret).update(h+'.'+p).digest('base64url'),s))throw Error();const data=JSON.parse(Buffer.from(p,'base64url'));if(data.exp&&data.exp*1000<Date.now())throw Error();return data.payload||data}catch{throw failure(403,'Assinatura inválida.')}}
function ticket(token){
  const item=sessions.get(token);if(!item||item.expires<Date.now())throw failure(403,'Sessão Office local expirada.')
  let metadata
  try{metadata=JSON.parse(readFileSync(join('/catalog',item.name+'.json'),'utf8'))}catch(error){if(item.name.startsWith('local-')||item.name.startsWith('smb-'))throw failure(403,'Documento local indisponível.');metadata={}}
  const owner=metadata.owner||'tiago.martins@ntl.com.br',grant=(metadata.grants||[]).find(entry=>entry.email===item.user)
  if(metadata.generation!==item.generation||metadata.origin==='smb'&&metadata.expires<Date.now()||metadata.deletedAt||metadata.purged||(item.user!==owner&&!grant))throw failure(403,'Acesso ao documento revogado.')
  return {...item,owner,title:metadata.name||item.title,readOnly:!!metadata.readOnly||(item.user!==owner&&grant?.role!=='write'),origin:metadata.origin,generation:metadata.generation,agent:metadata.agent}
}
async function documents(){return (await readdir(root)).filter(validName).sort().map(name=>({id:name,name,type:name.split('.').pop()}))}
async function commitSmb(item,bytes,before,after){
  const directory=join(root,'.smb-queue'),id=randomUUID()
  await mkdir(directory,{recursive:true})
  await writeFile(join(directory,id+'.bin'),bytes,{flag:'wx'})
  await writeFile(join(directory,id+'.tmp'),JSON.stringify({document:item.name,actor:item.user,agent:item.agent,generation:item.generation,before,after}),{flag:'wx'})
  await rename(join(directory,id+'.tmp'),join(directory,id+'.json'))
  try{
    const deadline=Date.now()+30000
    while(Date.now()<deadline){
      let ack
      try{ack=JSON.parse(await readFile(join(directory,id+'.ack'),'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
      if(ack){if(!ack.ok||ack.hash!==after)throw failure([403,409,413].includes(ack.status)?ack.status:503,ack.error||'Gravação SMB não confirmada.');return}
      await new Promise(done=>setTimeout(done,100))
    }
    throw failure(503,'Gravação SMB não confirmada. A cópia de recuperação local foi preservada.')
  }catch(error){
    const recovery=join(root,'.smb-recovery');await mkdir(recovery,{recursive:true})
    await copyFile(join(directory,id+'.bin'),join(recovery,item.name+'.bin'))
    throw error
  }finally{
    for(const suffix of ['.json','.bin','.ack','.tmp'])await rm(join(directory,id+suffix),{force:true})
  }
}
async function save(item,bytes){
  if(item.readOnly)throw failure(403,'Documento somente leitura.')
  if(busy.has(item.name))throw failure(409,'Outra gravação está em andamento.')
  busy.add(item.name)
  try{
    const file=pathFor(item.name),before=await readFile(file),epoch=active.get(item.name)
    if(!epoch||sha(before)!==epoch.hash)throw failure(409,'O documento foi alterado fora desta sessão. Reabra antes de salvar.')
    const hash=sha(bytes);if(hash===epoch.hash)return
    if(item.origin==='smb'){
      await commitSmb(item,bytes,epoch.hash,hash)
      const stage=join(root,'.stage-'+randomBytes(16).toString('hex'));await writeFile(stage,bytes,{flag:'wx'});await rename(stage,file);epoch.hash=hash
      return
    }
    const versions=join(root,'.versions',item.name);await mkdir(versions,{recursive:true})
    await copyFile(file,join(versions,Date.now()+'-'+epoch.hash),1)
    const stage=join(root,'.stage-'+randomBytes(16).toString('hex'))
    await writeFile(stage,bytes,{flag:'wx'});await rename(stage,file);epoch.hash=hash
    // Saving history is kept beside the payload; access metadata is mounted read-only.
    const log=join(root,'.activity');await mkdir(log,{recursive:true});await writeFile(join(log,Date.now()+'-'+randomBytes(8).toString('hex')+'.json'),JSON.stringify({document:item.name,actor:item.user,created:new Date().toISOString(),text:'Salvamento recebido do Collabora'}),{flag:'wx'})
    for(const old of (await readdir(log)).filter(name=>/^\d{13}-[a-f0-9]{16}\.json$/.test(name)).sort().reverse().slice(1000))await rm(join(log,old))
    const seen=new Set([hash]);let kept=0
    for(const name of (await readdir(versions)).sort().reverse()){
      const path=join(versions,name),digest=sha(await readFile(path))
      if(seen.has(digest)||kept>=2)await rm(path);else{seen.add(digest);kept++}
    }
  }finally{busy.delete(item.name)}
}
function release(item){const epoch=active.get(item.name);if(epoch?.engine===item.engine)active.delete(item.name)}
async function health(){try{const bytes=await fetchBytes('http://collabora:9980/hosting/discovery',1_000_000);return {collabora:bytes.toString().includes('wopi-discovery')}}catch{return {collabora:false}}}
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://office-bridge:8080'),path=url.pathname
    if(path==='/health')return json(res,200,{ok:true})
    if(path.startsWith('/internal/')){
      if(!equal(req.headers.authorization,'Bearer '+apiKey))throw failure(403,'Acesso negado.')
      if(path==='/internal/status'&&req.method==='GET')return json(res,200,{engines:await health(),documents:await documents()})
      if(path==='/internal/session'&&req.method==='POST'){
        const data=JSON.parse((await body(req,4096)).toString())
        if(data.engine!=='collabora'||typeof data.user!=='string'||data.user.length>254)throw failure(400,'Solicitação inválida.')
        const name=data.document;pathFor(name)
        if(!(await health())[data.engine])throw failure(503,'O editor local ainda não está pronto.')
        const now=Date.now();for(const [token,item] of sessions)if(item.expires<now)sessions.delete(token)
        for(const [file,item] of active)if(item.expires<now)active.delete(file)
        if(sessions.size>=100)throw failure(429,'Limite de sessões locais atingido.')
        let policy={}
        try{policy=JSON.parse(readFileSync(join('/catalog',name+'.json'),'utf8'))}catch{}
        let epoch=active.get(name)
        if(epoch&&epoch.generation!==policy.generation){active.delete(name);locks.delete(name);epoch=undefined}
        if(epoch&&epoch.engine!==data.engine)throw failure(409,'Este documento está aberto no outro editor. Feche a sessão anterior e aguarde o salvamento.')
        if(!epoch){epoch={engine:data.engine,generation:policy.generation,hash:sha(await readFile(pathFor(name))),key:randomBytes(24).toString('hex'),expires:now+1800000};active.set(name,epoch)}
        epoch.expires=now+1800000
        const token=randomBytes(32).toString('hex'),item={name,generation:policy.generation,title:typeof data.title==='string'?data.title.slice(0,255):name,engine:data.engine,user:data.user,key:epoch.key,expires:now+1800000}
        sessions.set(token,item)
        return json(res,200,{url:'http://127.0.0.1:8782/session/'+token})
      }
      throw failure(404,'Rota indisponível.')
    }
    if(path.startsWith('/session/')&&req.method==='GET'){
      const token=path.split('/')[2],item=ticket(token)
      let content
      if(item.engine==='onlyoffice'){
        const config={document:{fileType:item.name.split('.').pop(),key:item.key,title:item.title,url:'http://office-bridge:8080/document/'+token,permissions:{edit:true,download:true}},documentType:({docx:'word',xlsx:'cell',pptx:'slide'})[item.name.split('.').pop()],editorConfig:{lang:'pt-BR',mode:'edit',callbackUrl:'http://office-bridge:8080/callback/'+token,user:{id:sha(item.user),name:item.user},customization:{autosave:true,forcesave:true}},height:'100%',width:'100%'}
        config.token=jwt(config)
        content='<div id="office"></div><script src="http://127.0.0.1:8780/web-apps/apps/api/documents/api.js"></script><script>new DocsAPI.DocEditor("office",'+JSON.stringify(config).replace(/</g,'\\u003c')+')</script>'
      }else{
        const xml=(await fetchBytes('http://collabora:9980/hosting/discovery',1_000_000)).toString(),ext=item.name.split('.').pop()
        if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw failure(502,'Discovery inválido.')
        const action=(xml.match(/<action\b[^>]*>/g)||[]).find(value=>new RegExp('ext="'+ext+'"').test(value)&&/name="edit"/.test(value))
        const raw=action?.match(/urlsrc="([^"]+)"/)?.[1]?.replace(/&amp;/g,'&')
        if(!raw)throw failure(502,'Formato não disponível no Collabora.')
        const target=new URL(raw)
        if(target.hostname!=='collabora'||target.port!=='9980')throw failure(502,'Discovery fora do editor local.')
        target.protocol='http:';target.hostname='127.0.0.1';target.port='8781';target.searchParams.set('WOPISrc','http://office-bridge:8080/wopi/files/'+item.name);target.searchParams.set('lang','pt-BR')
        content='<form id="launch" method="post" action="'+html(target.href)+'"><input type="hidden" name="access_token" value="'+html(token)+'"><input type="hidden" name="access_token_ttl" value="'+item.expires+'"></form><script>document.getElementById("launch").submit()</script>'
      }
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"frame-ancestors http://127.0.0.1:8772 http://localhost:8772; default-src 'self' http://127.0.0.1:8780 http://127.0.0.1:8781; script-src 'self' 'unsafe-inline' http://127.0.0.1:8780; style-src 'unsafe-inline'; form-action http://127.0.0.1:8781"})
      return res.end('<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,#office{margin:0;width:100%;height:100%;overflow:hidden}</style>'+content+'</html>')
    }
    if(path.startsWith('/document/')&&req.method==='GET'){
      const item=ticket(path.split('/')[2]);const bytes=await readFile(pathFor(item.name));res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});return res.end(bytes)
    }
    if(path.startsWith('/callback/')&&req.method==='POST'){
      const item=ticket(path.split('/')[2]),data=JSON.parse((await body(req,1_000_000)).toString()),signed=verifiedJwt(data.token||String(req.headers.authorization||'').replace(/^Bearer /,''))
      if(signed.key!==data.key||signed.status!==data.status||signed.url!==data.url||data.key!==item.key)throw failure(403,'Callback inválido.')
      if([2,6].includes(data.status)){
        const download=new URL(data.url)
        if(!['http://onlyoffice','http://127.0.0.1:8780'].includes(download.origin)||download.username||download.password||!download.pathname.startsWith('/cache/'))throw failure(403,'Origem do documento recusada.')
        download.hostname='onlyoffice';download.port='80';await save(item,await fetchBytes(download))
      }
      if([2,4].includes(data.status))release(item)
      return json(res,200,{error:0})
    }
    if(path.startsWith('/wopi/files/')){
      const name=path.split('/')[3],item=ticket(url.searchParams.get('access_token'))
      if(item.engine!=='collabora'||name!==item.name)throw failure(403,'Documento inválido.')
      const file=pathFor(name),epoch=active.get(name)
      if(!epoch||epoch.key!==item.key)throw failure(409,'Sessão encerrada.')
      epoch.expires=Date.now()+1800000
      if(req.method==='GET'&&!path.endsWith('/contents'))return json(res,200,{BaseFileName:item.title,Size:(await stat(file)).size,OwnerId:sha(item.owner),UserId:sha(item.user),UserFriendlyName:item.user,Version:epoch.hash,UserCanWrite:!item.readOnly,SupportsUpdate:!item.readOnly,SupportsLocks:true,UserCanNotWriteRelative:true})
      if(req.method==='GET'&&path.endsWith('/contents')){const bytes=await readFile(file);res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});return res.end(bytes)}
      const lock=locks.get(name),current=lock&&lock.expires>Date.now()?lock.value:'',requested=String(req.headers['x-wopi-lock']||'')
      if(requested.length>1024)throw failure(400,'Lock inválido.')
      const conflict=()=>{res.setHeader('X-WOPI-Lock',current);throw failure(409,'Documento bloqueado por outra sessão.')}
      if(req.method==='POST'&&path.endsWith('/contents')){if(item.readOnly)throw failure(403,'Documento somente leitura.');if(current!==requested||!current)conflict();await save(item,await body(req));res.setHeader('X-WOPI-ItemVersion',epoch.hash);return json(res,200,{})}
      if(req.method==='POST'){
        const operation=req.headers['x-wopi-override']
        if(operation==='LOCK'){if(current&&current!==requested)conflict();if(!requested)throw failure(400,'Lock vazio.');locks.set(name,{value:requested,expires:Date.now()+1800000})}
        else if(operation==='REFRESH_LOCK'){if(current!==requested||!current)conflict();locks.set(name,{value:requested,expires:Date.now()+1800000})}
        else if(operation==='UNLOCK'){if(current!==requested||!current)conflict();locks.delete(name)}
        else if(operation==='GET_LOCK')res.setHeader('X-WOPI-Lock',current)
        else throw failure(501,'Operação WOPI não implementada.')
        return json(res,200,{})
      }
    }
    throw failure(404,'Rota indisponível.')
  }catch(error){json(res,error.status||500,{error:error.status?error.message:'Não foi possível concluir a operação Office local.'})}
}).listen(8080,'0.0.0.0')
