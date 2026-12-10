import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createFilesWriter} from '../server/utils/files-writer.ts'
test('move preserves data, rejects collisions and stays inside the share',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-move-')),writer=createFilesWriter(root)
  try{
    await writer.create('Destino',undefined)
    await writer.create('arquivo.txt',Buffer.from('original'))
    await writer.move('arquivo.txt','Destino')
    assert.equal(await readFile(join(root,'Destino','arquivo.txt'),'utf8'),'original')
    await assert.rejects(readFile(join(root,'arquivo.txt')),{code:'ENOENT'})
    await writer.create('arquivo.txt',Buffer.from('outro'))
    await assert.rejects(writer.move('arquivo.txt','Destino'),{code:'EEXIST'})
    assert.equal(await readFile(join(root,'arquivo.txt'),'utf8'),'outro')
    await assert.rejects(writer.move('Destino',''),{code:'EINVAL'})
    await assert.rejects(writer.move('arquivo.txt','../fora'))
    await assert.rejects(writer.move('arquivo.txt','.beta-internal'))
    await writer.move('Destino/arquivo.txt','Destino').then(()=>assert.fail('same directory accepted'),()=>{})
  }finally{await rm(root,{recursive:true,force:true})}
})
