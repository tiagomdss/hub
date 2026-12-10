import test from 'node:test'
import assert from 'node:assert/strict'
import {JSDOM} from 'jsdom'
import {readFileSync} from 'node:fs'
import {mailDragPreview} from '../app/utils/mail-drag-preview.ts'

test('native drag uses a compact safe card instead of cloning message HTML',()=>{
  const dom=new JSDOM('<body></body>'),document=dom.window.document
  let called=false
  const cleanup=mailDragPreview(document,{setDragImage(card,x,y){
    called=true
    assert.ok(document.body.contains(card))
    assert.equal(x,24);assert.equal(y,24)
    assert.equal(card.querySelector('strong')?.textContent,'<img src=x onerror=alert(1)>')
    assert.equal(card.querySelector('img'),null)
    assert.match(card.textContent||'',/Solte em uma pasta/)
  }},{subject:'<img src=x onerror=alert(1)>',count:1,grouped:false})
  assert.equal(called,true);cleanup();cleanup()
  assert.equal(document.body.children.length,0);dom.window.close()
})

test('selection count and grouped scope stay explicit and failed snapshots leave no DOM',()=>{
  const dom=new JSDOM('<body></body>'),document=dom.window.document
  const clear=mailDragPreview(document,{setDragImage(card){
    assert.equal(card.querySelector('strong')?.textContent,'3 e-mails selecionados')
    assert.match(card.textContent||'',/Mover conversa desta pasta/)
  }},{subject:'Assunto',count:3,grouped:true})
  clear()
  mailDragPreview(document,{setDragImage(){throw Error('unsupported')}},{subject:'',count:1,grouped:false})
  assert.equal(document.body.children.length,0);dom.window.close()
})

test('preview is removed automatically after the native drag snapshot',async()=>{
  const dom=new JSDOM('<body></body>')
  mailDragPreview(dom.window.document,{setDragImage(){}},{subject:'Teste',count:1,grouped:false})
  await new Promise(resolve=>setTimeout(resolve,10))
  assert.equal(dom.window.document.body.children.length,0);dom.window.close()
})

test('mail disables text selection, cleans drag state and accepts only valid destination folders',()=>{
  const app=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
  const css=readFileSync(new URL('../app/assets/mail-modern.css',import.meta.url),'utf8')
  assert.ok(app.includes('@pointerdown="beginPointerMail($event,message.id)"'))
  assert.ok(app.includes("useEventListener('pointerup'"))
  assert.ok(app.includes("useEventListener('pointercancel'"))
  assert.ok(app.includes("document.documentElement.style.userSelect='none'"))
  assert.match(app,/if\(!canDropMail\(id\)\)return/)
  assert.match(app,/id!==folder.value/)
  assert.match(css,/user-select:none/)
  assert.match(css,/folder-drop-available/)
})
