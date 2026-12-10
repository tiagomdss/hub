import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from '@vue/compiler-sfc'
const source=readFileSync(new URL('../app/components/HubFiles.vue',import.meta.url),'utf8')
test('folder navigation exposes a disabled-while-loading parent action',()=>{
  assert.ok(source.includes("path.value.split('/').slice(0,-1).join('/')"))
  assert.ok(source.includes('v-if="path" type="button" class="files-back" :disabled="loading||writing"'))
  assert.ok(source.includes('aria-label="Voltar à pasta anterior"'))
  assert.ok(source.includes('.editor-footer>small{display:none}'))
})
test('text editor protects unsaved changes and measures the UTF8 limit',()=>{
  for(const fragment of ['new TextEncoder().encode(formContent.value).length','contentBytes.value<=1_000_000','editorDirty.value','discardDialog.value?.showModal()','beforeunload','@cancel.prevent="requestEditorClose"','event.ctrlKey||event.metaKey','Editar conteúdo'])assert.ok(source.includes(fragment),fragment)
  const {descriptor,errors}=parse(source)
  assert.deepEqual(errors,[])
  assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:'HubFiles.vue',id:'files-editor-test'}).errors,[])
})
