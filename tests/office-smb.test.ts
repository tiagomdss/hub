import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash,randomUUID} from 'node:crypto'
import {createSmbOfficeWorkspace,smbOfficeId} from '../server/utils/office-smb-workspace.ts'
import {createFilesWriter} from '../server/utils/files-writer.ts'
import {createFilesReader} from '../server/utils/files-reader.ts'
const hash=(data:Buffer)=>createHash('sha256').update(data).digest('hex'),actor='tiago.martins@ntl.com.br'
const bytes=(value:string)=>Buffer.concat([Buffer.from([80,75,3,4]),Buffer.from(value)])
test('SMB workspace acknowledges only after a versioned commit and rejects revoked or stale requests',async()=>{
  const root=await mkdtemp(join(tmpdir(),'smb-office-')),source=await mkdtemp(join(tmpdir(),'smb-source-'))
  const writer=createFilesWriter(source),reader=createFilesReader(source),workspace=createSmbOfficeWorkspace(root)
  let allowed=true
  try{
    await writer.create('Contrato.docx',bytes('v1'))
    const prepared=await workspace.prepare({path:'Contrato.docx',actor,bytes:bytes('v1'),readOnly:false,authorize:async()=>{if(!allowed)throw Object.assign(Error('Revogado'),{statusCode:403})},commit:(data,baseline)=>writer.editOffice('Contrato.docx',data,baseline,actor)})
    const policy=JSON.parse(await readFile(join(root,'catalog',prepared.id+'.json'),'utf8'))
    const queue=join(root,'documents','.smb-queue')
    async function request(before:Buffer,after:Buffer,extra={}){
      const id=randomUUID();await writeFile(join(queue,id+'.bin'),after);await writeFile(join(queue,id+'.json'),JSON.stringify({document:prepared.id,actor,agent:policy.agent,generation:policy.generation,before:hash(before),after:hash(after),...extra}));await workspace.process();return JSON.parse(await readFile(join(queue,id+'.ack'),'utf8'))
    }
    assert.equal((await request(bytes('v1'),bytes('v2'))).ok,true)
    assert.deepEqual((await reader.download('Contrato.docx')).bytes,bytes('v2'))
    assert.equal((await writer.records('version','Contrato.docx')).length,1)
    assert.equal((await request(bytes('v1'),bytes('stale'))).status,409)
    allowed=false;assert.equal((await request(bytes('v2'),bytes('revoked'))).status,403)
    assert.deepEqual((await reader.download('Contrato.docx')).bytes,bytes('v2'))
    allowed=true
    await writer.editOffice('Contrato.docx',bytes('external'),hash(bytes('v2')),actor)
    const conflict=await request(bytes('v2'),bytes('overwrite'))
    assert.equal(conflict.ok,false)
    assert.deepEqual((await reader.download('Contrato.docx')).bytes,bytes('external'))
    await assert.rejects(workspace.prepare({path:'Contrato.docx',actor,bytes:bytes('external'),readOnly:false,authorize:async()=>{},commit:async()=>{}}),{statusCode:409})
  }finally{await rm(root,{recursive:true,force:true});await rm(source,{recursive:true,force:true})}
})
test('Office binary versions support over 1 MB and unsafe paths never become SMB identities',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-binary-')),writer=createFilesWriter(root)
  try{
    const original=Buffer.concat([bytes('v1'),Buffer.alloc(1_100_000)]),changed=Buffer.concat([bytes('v2'),Buffer.alloc(1_100_000)])
    await writer.create('Planilha.xlsx',original);await writer.editOffice('Planilha.xlsx',changed,hash(original),actor)
    const saved=(await writer.records('version','Planilha.xlsx'))[0]!
    assert.equal(saved.size,original.length)
    assert.deepEqual((await writer.downloadVersion(saved.id,'Planilha.xlsx')).bytes,original)
    for(const path of ['../outside.docx','a\\b.docx','https://host/a.docx','texto.txt'])assert.throws(()=>smbOfficeId(path))
  }finally{await rm(root,{recursive:true,force:true})}
})
