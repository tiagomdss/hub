import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createFilesWriter} from '../server/utils/files-writer.ts'
test('retain two distinct older contents, skip unchanged saves and download without restoring',async()=>{
  const root=await mkdtemp(join(tmpdir(),'beta-versions-')),writer=createFilesWriter(root)
  try{
    await writer.create('test.txt',Buffer.from('v1'))
    const save=async(content:string)=>writer.edit('test.txt',content,(await writer.text('test.txt')).version,'tester')
    await save('v1');assert.equal((await writer.records('version','test.txt')).length,0)
    await save('v2');await save('v3');await save('v4')
    const versions=await writer.records('version','test.txt')
    assert.equal(versions.length,2)
    assert.ok(versions.every(version=>version.size===2))
    const metadataPath=join(root,'.beta-internal',versions[0]!.id,'metadata.json')
    const metadata=JSON.parse(await readFile(metadataPath,'utf8'))
    await writeFile(metadataPath,JSON.stringify({...metadata,size:999999}))
    assert.equal((await writer.records('version','test.txt')).find(version=>version.id===versions[0]!.id)?.size,2)
    const contents=[]
    for(const version of versions)contents.push((await writer.downloadVersion(version.id,'test.txt')).bytes.toString())
    assert.deepEqual(contents.sort(),['v2','v3'])
    assert.equal((await writer.text('test.txt')).content,'v4')
    await assert.rejects(writer.downloadVersion(versions[0]!.id,'other.txt'),{code:'EACCES'})
    const trash=await writer.trash('test.txt','tester')
    await assert.rejects(writer.downloadVersion(trash.trashId,'test.txt'),{code:'EACCES'})
    await writer.restore(trash.trashId)
    await save('v3')
    const dedup=await writer.records('version','test.txt'),bytes=[]
    for(const version of dedup)bytes.push((await writer.downloadVersion(version.id,'test.txt')).bytes.toString())
    assert.equal(new Set(bytes).size,bytes.length);assert.ok(!bytes.includes('v3'))
    for(const name of await readdir(join(root,'.beta-internal'))){assert.ok(!(await readdir(join(root,'.beta-internal',name))).includes('replacement'))}
  }finally{await rm(root,{recursive:true,force:true})}
})
