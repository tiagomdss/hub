import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,mkdir,writeFile,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileRelativePath,fileAccountAllowed} from '../shared/files.ts'
import {createFilesReader} from '../server/utils/files-reader.ts'

test('file paths reject traversal, UNC escapes, streams, controls and Windows aliases',()=>{
  for(const path of ['..','../outside','folder/../outside','/absolute','a//b','a/','a\\b','\\\\server\\share','C:foo','foo:bar','a\0b','a\nb','a.','a ','NUL','CON.txt','com1','lpt9.txt',[],{},5])assert.throws(()=>fileRelativePath(path),String(path))
  assert.equal(fileRelativePath(undefined),'');assert.equal(fileRelativePath('Contratos/Documento 2026.pdf'),'Contratos/Documento 2026.pdf')
})
test('local Windows adapter does not expose an existing desktop SMB session to other app accounts',()=>{
  assert.equal(fileAccountAllowed('Tiago.Martins@ntl.com.br'),true)
  for(const email of ['rayanne.barbosa@ntl.com.br','tiago.martins@example.com','tiago.martins@ntl.com.br.evil'])assert.equal(fileAccountAllowed(email),false)
})
test('reader lists folders first, reads originals and rejects paths outside its root',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-files-'))
  try{
    await mkdir(join(root,'Documentos'));await writeFile(join(root,'LEIA-ME.txt'),'Original')
    const reader=createFilesReader(root),data=await reader.list('')
    assert.deepEqual(data.entries.map(file=>[file.name,file.kind]),[['Documentos','folder'],['LEIA-ME.txt','file']])
    assert.equal((await reader.download('LEIA-ME.txt')).bytes.toString(),'Original')
    assert.equal((await reader.list('Documentos')).entries.length,0)
    await assert.rejects(reader.download('../outside'));await assert.rejects(reader.download(''));await assert.rejects(reader.download('Documentos'))
  }finally{await rm(root,{recursive:true,force:true})}
})
test('reader never traverses junctions to another directory',async t=>{
  const root=await mkdtemp(join(tmpdir(),'beta-links-')),outside=await mkdtemp(join(tmpdir(),'beta-outside-'))
  try{
    await writeFile(join(outside,'private.txt'),'Outside')
    try{await symlink(outside,join(root,'shortcut'),process.platform==='win32'?'junction':'dir')}catch(e:any){if(e.code==='EPERM'){t.skip('Junction creation unavailable in this sandbox');return}throw e}
    const reader=createFilesReader(root)
    assert.equal((await reader.list('')).entries.length,0)
    await assert.rejects(reader.download('shortcut/private.txt'))
  }finally{await rm(root,{recursive:true,force:true});await rm(outside,{recursive:true,force:true})}
})
test('reader refuses downloads beyond the documented 25 MB bound',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-size-'))
  try{
    await writeFile(join(root,'large.bin'),Buffer.alloc(25_000_001))
    await assert.rejects(createFilesReader(root).download('large.bin'),{code:'EFBIG'})
  }finally{await rm(root,{recursive:true,force:true})}
})
