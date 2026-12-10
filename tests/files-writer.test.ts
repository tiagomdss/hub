import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createFilesWriter} from '../server/utils/files-writer.ts'
import {createFilesReader} from '../server/utils/files-reader.ts'
import {fileRelativePath} from '../shared/files.ts'

test('create folders, new text and uploads never overwrite existing items',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-create-')),writer=createFilesWriter(root)
  try{
    await writer.create('Pasta',undefined);await writer.create('Pasta/texto.txt',Buffer.from('Original'))
    await writer.create('anexo.bin',Buffer.from([0,1,2,255]))
    assert.equal((await writer.text('Pasta/texto.txt')).content,'Original')
    await assert.rejects(writer.create('Pasta/texto.txt',Buffer.from('Substituir')),{code:'EEXIST'})
    assert.equal(await readFile(join(root,'Pasta','texto.txt'),'utf8'),'Original')
    await assert.rejects(writer.create('../outside',undefined))
  }finally{await rm(root,{recursive:true,force:true})}
})
test('editing preserves a version, rejects stale content and can restore older content',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-edit-')),writer=createFilesWriter(root)
  try{
    await writer.create('texto.txt',Buffer.from('v1'))
    const first=await writer.text('texto.txt');await writer.edit('texto.txt','v2',first.version,'actor@example.com')
    await assert.rejects(writer.edit('texto.txt','stale',first.version,'actor@example.com'),{code:'ESTALE'})
    const versions=await writer.records('version','texto.txt');assert.equal(versions.length,1)
    assert.equal(versions[0]?.actor,'actor@example.com')
    await writer.restoreVersion(versions[0]!.id,(await writer.text('texto.txt')).version,'actor@example.com')
    assert.equal((await writer.text('texto.txt')).content,'v1')
    // The restored content is current again, so its duplicate older copy is removed.
    assert.equal((await writer.records('version','texto.txt')).length,1)
    assert.deepEqual((await createFilesReader(root).list('')).entries.map(item=>item.name),['texto.txt'])
  }finally{await rm(root,{recursive:true,force:true})}
})
test('deletion moves whole folders into recoverable trash and restore does not overwrite',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-trash-')),writer=createFilesWriter(root)
  try{
    await writer.create('Pasta',undefined);await writer.create('Pasta/a.txt',Buffer.from('preservado'))
    const deleted=await writer.trash('Pasta','actor@example.com')
    assert.equal((await createFilesReader(root).list('')).entries.length,0)
    assert.equal((await writer.records('trash')).length,1)
    await writer.restore(deleted.trashId)
    assert.equal(await readFile(join(root,'Pasta','a.txt'),'utf8'),'preservado')
    assert.equal((await writer.records('trash')).length,0)
    const again=await writer.trash('Pasta/a.txt','actor@example.com');await writer.create('Pasta/a.txt',Buffer.from('new'))
    await assert.rejects(writer.restore(again.trashId),{code:'EEXIST'})
    assert.equal(await readFile(join(root,'Pasta','a.txt'),'utf8'),'new')
    await assert.rejects(writer.trash('','actor@example.com'),{code:'EACCES'})
  }finally{await rm(root,{recursive:true,force:true})}
})
test('private versions and snapshot namespace cannot be accessed through public paths',()=>{
  for(const name of ['.beta-internal','.beta-internal/anything','Pasta/.beta-temp','.zfs','.ZFS/snapshot'])assert.throws(()=>fileRelativePath(name))
})
test('binary and oversized content is not accepted by the text editor',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-text-')),writer=createFilesWriter(root)
  try{
    await writer.create('binary.txt',Buffer.from([0,1,2]));await assert.rejects(writer.text('binary.txt'))
    await writer.create('photo.png',Buffer.from('not text'));await assert.rejects(writer.text('photo.png'),{code:'ENOTSUP'})
    await writer.create('texto.txt',Buffer.from('original'))
    await assert.rejects(writer.edit('texto.txt','a'.repeat(1_000_001),(await writer.text('texto.txt')).version,'actor'),{code:'ENOTSUP'})
    await writeFile(join(root,'bad.txt'),Buffer.from([0xff,0xff]));await assert.rejects(writer.text('bad.txt'),{code:'ENOTSUP'})
  }finally{await rm(root,{recursive:true,force:true})}
})
