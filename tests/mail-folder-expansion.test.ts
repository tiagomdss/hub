import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('parent folders expose a separate visible and named expansion control',()=>{
  const source=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
  assert.match(source,/v-if="hasChildren\(item\)"/)
  assert.match(source,/:aria-expanded="!collapsedFolders.includes\(item.id\)"/)
  assert.match(source,/@click.stop="toggleFolder\(item.id\)"/)
  assert.match(source,/@click="changeFolder\(item.id\)"/)
  assert.match(source,/folder-expand relative!/)
  assert.match(source,/max-\[760px\]:min-h-11!/)
  assert.match(source,/hover:bg-transparent! active:bg-transparent!/)
  assert.match(source,/rotate-90.*collapsedFolders.includes\(item.id\)/)
  assert.match(source,/mailFolderGroups\(folders.value,collapsedFolders.value/)
})
