import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createFilesWriter} from '../server/utils/files-writer.ts'
import {fileAdministrator,trashExpires,fileRelativePath} from '../shared/files.ts'

test('only the two official full account identities are administrators',()=>{
  assert.equal(fileAdministrator('Tiago.Martins@ntl.com.br'),true)
  assert.equal(fileAdministrator('wagner.calazans@ntl.com.br'),true)
  for(const value of ['tiago.martins','wagner.calazans@other.com','other@ntl.com.br'])assert.equal(fileAdministrator(value),false)
  assert.throws(()=>fileRelativePath('.BETA-internal/data'))
})
test('retention starts at trash time and permanent removal cannot delete active files or versions',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-retention-'))
  let now=Date.parse('2026-10-22T12:00:00Z')
  const writer=createFilesWriter(root,()=>now),admin='tiago.martins@ntl.com.br'
  try{
    await writer.create('active.txt',Buffer.from('active'))
    await writer.create('old.txt',Buffer.from('old'))
    const trashed=await writer.trash('old.txt',admin)
    assert.equal(trashExpires((await writer.records('trash'))[0]!.created),'2026-11-21T12:00:00.000Z')
    await assert.rejects(writer.purge(trashed.trashId,'other@ntl.com.br'),{code:'EACCES'})
    await assert.rejects(writer.purge(trashed.trashId,admin,true),{code:'EINVAL'})
    now+=30*86400000
    await assert.rejects(writer.restore(trashed.trashId),{code:'ESTALE'})
    await writer.purge(trashed.trashId,admin,true)
    assert.equal((await writer.records('trash')).length,0)
    assert.equal(await readFile(join(root,'active.txt'),'utf8'),'active')
    await writer.edit('active.txt','updated',(await writer.text('active.txt')).version,admin)
    await assert.rejects(writer.purge((await writer.records('version'))[0]!.id,admin),{code:'EINVAL'})
    const manual=await writer.trash('active.txt',admin)
    await writer.purge(manual.trashId,'wagner.calazans@ntl.com.br')
    await assert.rejects(writer.restore(manual.trashId))
    await assert.rejects(writer.purge('../outside',admin),{code:'EINVAL'})
  }finally{await rm(root,{recursive:true,force:true})}
})
