import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
test('mobile folders always expose closure and block underlying mail, except during drag',()=>{
  assert.match(source,/aria-label="Fechar pastas"/)
  assert.match(source,/aria-label="Fechar painel de pastas"/)
  assert.match(source,/@keydown.esc.stop="mobileFoldersOpen=false"/)
  assert.match(source,/compactMail.value&&mobileFoldersOpen.value&&!draggedMessages.value.length/)
  assert.equal((source.match(/:inert="mailDrawerBlocking"/g)||[]).length,2)
  assert.match(source,/async function open\(message: Message\)\s*\{\s*mobileFoldersOpen.value=false/)
})
