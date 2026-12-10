import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createFilesWriter} from '../server/utils/files-writer.ts'
test('renaming files preserves contents and refuses duplicate or unsafe names',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-rename-')),writer=createFilesWriter(root)
  try{
    await writer.create('before.txt',Buffer.from('preserved'))
    const result=await writer.renameItem('before.txt','after.txt')
    assert.equal(result.from,'before.txt');assert.equal(result.path,'after.txt')
    assert.equal(await readFile(join(root,'after.txt'),'utf8'),'preserved')
    await assert.rejects(readFile(join(root,'before.txt')),{code:'ENOENT'})
    await writer.create('exists.txt',Buffer.from('existing'))
    await assert.rejects(writer.renameItem('after.txt','exists.txt'),{code:'EEXIST'})
    assert.equal(await readFile(join(root,'exists.txt'),'utf8'),'existing')
    for(const name of ['../out','folder/name','.beta-internal',''])await assert.rejects(writer.renameItem('after.txt',name))
    await assert.rejects(writer.renameItem('','root'),{code:'EACCES'})
    if(process.platform==='win32'){
      await writer.create('Folder',undefined);await writer.create('Folder/child.txt',Buffer.from('child'))
      await writer.renameItem('Folder','Renamed')
      assert.equal(await readFile(join(root,'Renamed','child.txt'),'utf8'),'child')
      await writer.create('Other',undefined)
      await assert.rejects(writer.renameItem('Renamed','Other'),{code:'EEXIST'})
    }
  }finally{await rm(root,{recursive:true,force:true})}
})
