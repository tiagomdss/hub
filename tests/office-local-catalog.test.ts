import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm,readFile,writeFile,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createLocalOfficeCatalog} from '../server/utils/office-local-catalog.ts'

test('local Office uploads preserve names, use stable safe ids and never overwrite duplicates',async()=>{
  const root=await mkdtemp(join(tmpdir(),'office-catalog-')),catalog=createLocalOfficeCatalog(root)
  const bytes=Buffer.from([0x50,0x4b,0x03,0x04,1,2,3,4])
  try{
    const a=await catalog.upload('Contrato (2).DOCX',bytes),b=await catalog.upload('Contrato (2).DOCX',bytes)
    assert.notEqual(a.id,b.id);assert.match(a.id,/^local-[a-f0-9-]+\.docx$/)
    const listed=await catalog.list()
    assert.equal(listed.length,2);assert.equal(listed[0]!.name,'Contrato (2).DOCX')
    assert.deepEqual(await readFile(join(root,'documents',a.id)),bytes)
    const updated=Buffer.concat([bytes,Buffer.from('saved locally')])
    await writeFile(join(root,'documents',a.id),updated)
    assert.equal((await catalog.list()).find(doc=>doc.id===a.id)!.size,updated.length)
    for(const name of ['../file.docx','a\\b.docx','file.exe','file.docx\0'])await assert.rejects(catalog.upload(name,bytes),{statusCode:400})
    await assert.rejects(catalog.upload('bad.docx',Buffer.from('not a zip')),{statusCode:400})
    await assert.rejects(catalog.upload('huge.docx',Buffer.alloc(25_000_001)),{statusCode:413})
  }finally{await rm(root,{recursive:true,force:true})}
})
