import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from 'vue/compiler-sfc'
test('login omits app navigation, workspace header and context until connected',()=>{
  const source=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8'),{descriptor}=parse(source)
  assert.match(source,/<aside v-if="connected" class="rail(?:\s[^"]*)?"/)
  assert.match(source,/<header v-if="connected"(?:\s+[^>]*)?>/)
  assert.match(source,/<div v-if="connected" class="context">/)
  assert.match(source,/:class="\{'is-login':!connected\}"/)
  assert.equal(compileTemplate({source:descriptor.template!.content,filename:'app.vue',id:'login-shell'}).errors.length,0)
})
