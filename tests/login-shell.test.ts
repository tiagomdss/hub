import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from 'vue/compiler-sfc'
test('login omits the global launcher and workspace header until connected',()=>{
  const source=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8'),{descriptor}=parse(source)
  assert.doesNotMatch(source,/<aside[^>]*class="rail/)
  assert.match(source,/<header v-if="connected"[^>]*>[\s\S]*?<HubAppLauncher[^>]*@navigate="openHubApp"[^>]*\/>[\s\S]*?<\/header>/)
  assert.match(source,/:class="\{'is-login':!connected\}"/)
  assert.equal(compileTemplate({source:descriptor.template!.content,filename:'app.vue',id:'login-shell'}).errors.length,0)
})
