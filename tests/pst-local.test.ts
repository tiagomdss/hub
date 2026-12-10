import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {validatePst,pstDownloadName} from '../shared/pst-local.ts'

test('PST accepts only the expected extension and binary signature',()=>{
  const header=new Uint8Array([0x21,0x42,0x44,0x4e])
  assert.doesNotThrow(()=>validatePst('Arquivo.PST',header))
  assert.throws(()=>validatePst('arquivo.exe',header))
  assert.throws(()=>validatePst('arquivo.pst',new Uint8Array([0,0,0,0])))
  assert.throws(()=>validatePst('arquivo.pst',new Uint8Array()))
})
test('download names never preserve filesystem paths or control characters',()=>{
  assert.equal(pstDownloadName('../../documento.pdf'),'documento.pdf')
  assert.equal(pstDownloadName('C:\\pasta\\arquivo.txt'),'arquivo.txt')
  assert.equal(pstDownloadName('a\u0000b?.txt'),'a_b_.txt')
  assert.equal(pstDownloadName(''),'anexo')
  assert.equal(pstDownloadName('x'.repeat(300)).length,180)
})
test('PST UI and worker do not upload, persist, or render active message HTML',async()=>{
  const ui=await readFile(new URL('../app/components/HubPst.client.vue',import.meta.url),'utf8')
  const worker=await readFile(new URL('../app/workers/pst.worker.ts',import.meta.url),'utf8')
  assert.doesNotMatch(ui+worker,/\$fetch|fetch\(|XMLHttpRequest|localStorage|indexedDB|v-html|srcdoc/)
  assert.match(ui,/worker\?\.terminate\(\)/)
  assert.match(ui,/\{\{body\}\}/)
  assert.match(worker,/file\.slice\(position,position\+length\)/)
  assert.match(worker,/offset\+40/)
})
test('local public fixture opens through the same parser and reads paged messages', {skip:!process.env.PST_TEST_FILE},async()=>{
  // Node hosts the worker logic here; no browser, upload or corporate messages are involved.
  const original=(globalThis as any).self
  ;(globalThis as any).self={postMessage(){}}
  try{
    const {execute}=await import('../app/workers/pst.worker.ts')
    const bytes=await readFile(process.env.PST_TEST_FILE!)
    const root=await execute('open',{file:new File([bytes],'fixture.pst')})
    let list=await execute('list',{folder:root.id,offset:0})
    assert.ok(Array.isArray(list.folders))
    let folder=root.id
    for(let depth=0;!list.rows.length&&list.folders.length&&depth<12;depth++){
      folder=list.folders[0].id
      list=await execute('list',{folder,offset:0})
    }
    assert.ok(list.rows.length>0,'fixture should contain readable messages')
    assert.ok(list.rows.length<=40)
    const detail=await execute('message',{folder,index:list.rows[0].index})
    assert.equal(typeof detail.subject,'string')
    assert.equal(typeof detail.body,'string')
    assert.ok(Array.isArray(detail.attachments))
  }finally{(globalThis as any).self=original}
})
