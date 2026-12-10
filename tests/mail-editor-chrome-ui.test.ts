import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileScript,compileTemplate} from 'vue/compiler-sfc'
import postcss from 'postcss'

test('rich editor chrome uses Tailwind and Nuxt UI with touch-sized controls',()=>{
  const source=readFileSync(new URL('../app/components/MailRichEditor.vue',import.meta.url),'utf8')
  const {descriptor,errors}=parse(source)
  assert.deepEqual(errors,[])
  const script=compileScript(descriptor,{id:'editor-chrome'})
  assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:'MailRichEditor.vue',id:'editor-chrome',compilerOptions:{bindingMetadata:script.bindings}}).errors,[])
  assert.match(source,/\[&_button\]:min-h-11! \[&_button\]:min-w-11!/)
  assert.match(source,/\[&_button\[aria-pressed=true\]\]:bg-\(--soft\)!/)
  assert.doesNotMatch(descriptor.template!.content,/<(?:button|input|select|textarea)\b/)
  const css=postcss.parse(readFileSync(new URL('../app/assets/mail-composer.css',import.meta.url),'utf8'))
  css.walkRules(rule=>{for(const selector of postcss.list.comma(rule.selector))assert.doesNotMatch(selector,/^\.rich-(?:toolbar|link|editor|hint)(?:[ >.:]|$)/)})
  assert.ok(css.toString().includes('.rich-content .tiptap'),'editable document formatting remains isolated')
  assert.match(source,/insertImageFile/)
  assert.match(source,/createSignatureWriter/)
  const writer=readFileSync(new URL('../app/utils/mail-signature-writer.ts',import.meta.url),'utf8')
  assert.match(writer,/editor\.chain\(\)\.insertContentAt/)
  assert.match(writer,/updateSelection:false/)
})
