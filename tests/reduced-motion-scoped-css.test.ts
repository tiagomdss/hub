import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {compileStyle,parse} from 'vue/compiler-sfc'
import {JSDOM} from 'jsdom'
import {compile} from '@tailwindcss/node'
import {fileURLToPath} from 'node:url'

function compiledStyles(name:string){
  const source=readFileSync(new URL('../app/components/'+name,import.meta.url),'utf8')
  const {descriptor}=parse(source)
  return descriptor.styles.map(style=>{
    const compiled=compileStyle({source:style.content,filename:name,id:'data-v-motion-test',scoped:style.scoped})
    assert.deepEqual(compiled.errors,[])
    return compiled.code
  }).join('\n')
}

test('compiled reduced-motion CSS hides only the sent animation, never the document',()=>{
  const theme=readFileSync(new URL('../app/assets/ui.css',import.meta.url),'utf8')
  const rule=theme.match(/:root\[data-reduced-motion=true\] \.sent-flight\s*\{[^}]+\}/)?.[0]
  assert.ok(rule,'theme must hide only the sent flight when reduced motion is active')
  const css=rule
  const dom=new JSDOM('<!doctype html><html><head></head><body><main>Application</main><div class="sent-flight" data-v-motion-test></div></body></html>')
  const {document}=dom.window
  const style=document.createElement('style');style.textContent=css;document.head.append(style)
  try{
    for(const theme of ['light','dark']){
      document.documentElement.dataset.hubTheme=theme
      document.documentElement.dataset.reducedMotion='true'
      assert.notEqual(dom.window.getComputedStyle(document.documentElement).display,'none',theme+' document must remain visible')
      assert.equal(dom.window.getComputedStyle(document.querySelector('.sent-flight')!).display,'none')
      document.documentElement.dataset.reducedMotion='false'
      assert.notEqual(dom.window.getComputedStyle(document.documentElement).display,'none')
      assert.notEqual(dom.window.getComputedStyle(document.querySelector('.sent-flight')!).display,'none')
    }
  }finally{dom.window.close()}
})

test('calendar reduced-motion utility compiles to an element descendant, never the root',async()=>{
  const source=readFileSync(new URL('../app/components/HubCalendar.vue',import.meta.url),'utf8')
  const candidate='[:root[data-reduced-motion=true]_&]:translate-y-0'
  assert.ok(source.includes(candidate))
  const compiler=await compile('@import "tailwindcss";',{base:fileURLToPath(new URL('..',import.meta.url)),onDependency:()=>{}})
  const css=compiler.build([candidate])
  assert.match(css,/:root\[data-reduced-motion=true\] \.\\\[/)
  assert.match(css,/translate/)
  assert.doesNotMatch(css,/:root\[data-reduced-motion=true\]\s*\{\s*display:\s*none/)
})
