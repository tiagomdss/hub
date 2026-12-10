import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileScript,compileTemplate} from 'vue/compiler-sfc'
import {compile} from '@tailwindcss/node'

test('settings keep Nuxt UI controls and a bounded responsive content area',()=>{
  for(const name of ['HubSettings','MailSignatureSettings']){
    const source=readFileSync(new URL('../app/components/'+name+'.vue',import.meta.url),'utf8')
    const {descriptor,errors}=parse(source)
    assert.deepEqual(errors,[])
    const script=compileScript(descriptor,{id:name})
    const template=compileTemplate({source:descriptor.template!.content,filename:name+'.vue',id:name,compilerOptions:{bindingMetadata:script.bindings}})
    assert.deepEqual(template.errors,[])
  }
  const settings=readFileSync(new URL('../app/components/HubSettings.vue',import.meta.url),'utf8')
  assert.match(settings,/max-w-\[1120px\]!/)
  assert.match(settings,/min-h-0 min-w-0 overflow-y-auto overflow-x-hidden/)
  assert.match(settings,/grid-cols-1 grid-rows-\[auto_minmax\(0,1fr\)\]/)
})

test('switch track and thumb have explicit size, checked states and reduced motion',async()=>{
  const source=readFileSync(new URL('../app/app.config.ts',import.meta.url),'utf8')
  const switchConfig=source.slice(source.indexOf('switch: {'),source.indexOf('checkbox: {'))
  for(const candidate of ['h-[30px]!','w-14!','size-6!','data-[state=checked]:translate-x-[29px]!','data-[state=unchecked]:translate-x-[3px]!','data-[state=checked]:bg-primary!','motion-reduce:transition-none'])assert.ok(switchConfig.includes(candidate),candidate)
  const compiler=await compile('@import "tailwindcss";',{base:process.cwd(),onDependency:()=>{}})
  const css=compiler.build(['h-[30px]!','w-14!','size-6!','data-[state=checked]:translate-x-[29px]!','data-[state=unchecked]:translate-x-[3px]!'])
  assert.match(css,/height: 30px !important/)
  assert.match(css,/29px !important/)
  assert.match(css,/3px !important/)
})
