import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from 'vue/compiler-sfc'
import {compile} from '@tailwindcss/node'
import {fileURLToPath} from 'node:url'

const source=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
test('reader layout compiles without the retired reader stylesheet',()=>{
  const {descriptor,errors}=parse(source)
  assert.deepEqual(errors,[])
  assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:'app.vue',id:'mail-reader-layout'}).errors,[])
  const config=readFileSync(new URL('../nuxt.config.ts',import.meta.url),'utf8')
  assert.doesNotMatch(config,/mail-reader\.css/)
  for(const value of ['max-[1360px]:p-[22px]!','max-[760px]:p-4!','grid-cols-[repeat(auto-fill,minmax(min(100%,260px),340px))]!','min-h-12!'])assert.ok(source.includes(value),value)
})

test('attachment layout utilities generate a bounded grid for narrow reading panes',async()=>{
  const compiler=await compile('@import "tailwindcss";',{base:fileURLToPath(new URL('..',import.meta.url)),onDependency:()=>{}})
  const css=compiler.build(['grid-cols-[repeat(auto-fill,minmax(min(100%,260px),340px))]!','grid-cols-[26px_minmax(0,1fr)_auto]!','max-[760px]:p-4!'])
  assert.match(css.replace(/\s/g,''),/repeat\(auto-fill,minmax\(min\(100%,260px\),340px\)\)/)
  assert.match(css,/26px minmax\(0,1fr\) auto/)
  assert.match(css,/padding: calc\(var\(--spacing\) \* 4\) !important/)
})

test('reader migration preserves privacy and attachment action guards',()=>{
  assert.match(source,/v-if="canPreview\(file\)"/)
  assert.match(source,/v-if="file.size <= 25_000_000"/)
  assert.match(source,/@click="downloadAttachment\(attachmentUrl\(file\),file.name\)"/)
  const download=readFileSync(new URL('../app/composables/useMailAttachmentDownload.ts',import.meta.url),'utf8')
  assert.match(download,/link\.download\s*=\s*name/)
  assert.match(download,/credentials:\s*'same-origin'/)
  assert.match(download,/headers\.get\('Content-Disposition'\)\?\.startsWith\('attachment;'/)
  assert.match(source,/@click="previewAttachment\(file\)"/)
  const body=readFileSync(new URL('../app/components/MailBody.vue',import.meta.url),'utf8')
  assert.match(body,/sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"/)
  assert.match(body,/referrerpolicy="no-referrer"/)
})
