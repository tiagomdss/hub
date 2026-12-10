import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,mkdir,writeFile,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createLocalOfficeLibrary} from '../server/utils/office-local-library.ts'

const tiago='tiago.martins@ntl.com.br',wagner='wagner.calazans@ntl.com.br',bytes=Buffer.from([80,75,3,4,1,2,3])
test('local library enforces owner, grants, revocation and persistent comments without duplicate payloads',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-library-')),library=createLocalOfficeLibrary(root)
  try{
    const doc=await library.upload(tiago,'Contrato.docx',bytes)
    assert.equal((await library.list(wagner)).documents.length,0)
    await assert.rejects(library.details(doc.id,wagner),{statusCode:403})
    await assert.rejects(library.download(doc.id,wagner),{statusCode:403})
    await library.action(doc.id,tiago,{action:'grant',email:wagner,role:'read'})
    assert.equal((await library.list(wagner)).documents[0]!.role,'read')
    assert.equal((await library.opened(doc.id,wagner)).readOnly,true)
    for(const action of ['trash','rename','grant'])await assert.rejects(library.action(doc.id,wagner,{action,name:'Changed.docx',email:tiago,role:'write'}),{statusCode:403})
    await library.action(doc.id,wagner,{action:'comment',text:'Conferir cláusula 2'})
    await Promise.all([library.action(doc.id,tiago,{action:'comment',text:'A'}),library.action(doc.id,wagner,{action:'comment',text:'B'})])
    assert.equal((await library.details(doc.id,tiago)).comments.length,3)
    assert.equal((await createLocalOfficeLibrary(root).details(doc.id,tiago)).comments.length,3)
    await library.action(doc.id,wagner,{action:'favorite',value:true})
    assert.equal((await library.list(wagner)).documents[0]!.favorite,true)
    assert.equal((await library.list(tiago)).documents[0]!.favorite,false)
    await library.action(doc.id,tiago,{action:'grant',email:wagner,role:'write'})
    assert.equal((await library.opened(doc.id,wagner)).readOnly,false)
    await library.action(doc.id,wagner,{action:'rename',name:'Contrato revisado.docx'})
    assert.equal((await library.list(tiago)).documents[0]!.name,'Contrato revisado.docx')
    assert.deepEqual((await library.download(doc.id,wagner)).bytes,bytes)
    assert.ok((await library.details(doc.id,tiago)).activity.some(entry=>entry.actor===wagner&&entry.text==='Download solicitado'))
    await library.action(doc.id,tiago,{action:'revoke',email:wagner})
    await assert.rejects(library.opened(doc.id,wagner),{statusCode:403})
    await assert.rejects(library.action(doc.id,tiago,{action:'grant',email:'unknown@example.com',role:'read'}),{statusCode:400})
  }finally{await rm(root,{recursive:true,force:true})}
})
test('local trash revokes access, restores before expiry and retains audit after automatic expiry',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-trash-'));let now=Date.now();const library=createLocalOfficeLibrary(root,()=>now)
  try{
    const doc=await library.upload(tiago,'Planilha.xlsx',bytes)
    await assert.rejects(library.action(doc.id,tiago,{action:'purge'}),{statusCode:403})
    await library.action(doc.id,tiago,{action:'trash'})
    await assert.rejects(library.opened(doc.id,tiago),{statusCode:403})
    await assert.rejects(library.download(doc.id,tiago),{statusCode:403})
    await library.action(doc.id,tiago,{action:'restore'})
    assert.equal((await library.list(tiago)).documents.length,1)
    await library.action(doc.id,tiago,{action:'trash'})
    now+=30*86400000
    assert.equal((await library.list(tiago)).documents.length,0)
    await assert.rejects(readFile(join(root,'documents',doc.id)),{code:'ENOENT'})
    assert.ok(JSON.parse(await readFile(join(root,'catalog',doc.id+'.json'),'utf8')).activity.some((entry:any)=>entry.actor==='system:retention'))
  }finally{await rm(root,{recursive:true,force:true})}
})
test('version downloads verify permission and cannot escape the local version directory',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-history-')),library=createLocalOfficeLibrary(root)
  try{
    const doc=await library.upload(tiago,'Slides.pptx',bytes),version=Date.now()+'-'+'a'.repeat(64)
    const dir=join(root,'documents','.versions',doc.id);await mkdir(dir,{recursive:true});await writeFile(join(dir,version),bytes)
    assert.equal((await library.details(doc.id,tiago)).versions.length,1)
    assert.deepEqual((await library.download(doc.id,tiago,version)).bytes,bytes)
    await assert.rejects(library.download(doc.id,tiago,'../../outside'),{statusCode:404})
    await assert.rejects(library.details('../outside.docx',tiago),{statusCode:400})
    await library.action(doc.id,tiago,{action:'trash'});await library.action(doc.id,tiago,{action:'purge'})
    await assert.rejects(readFile(join(dir,version)),{code:'ENOENT'})
  }finally{await rm(root,{recursive:true,force:true})}
})
