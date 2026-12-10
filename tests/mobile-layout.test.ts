import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileStyle} from 'vue/compiler-sfc'
import postcss from 'postcss'
import {compile} from '@tailwindcss/node'
import {fileURLToPath} from 'node:url'

async function styles(file:string){
  const {descriptor}=parse(readFileSync(new URL('../app/components/'+file,import.meta.url),'utf8'))
  const output=[]
  for(const style of descriptor.styles){
    const tailwind=await compile(style.content,{base:fileURLToPath(new URL('../app/components',import.meta.url)),onDependency:()=>{}})
    output.push(compileStyle({source:tailwind.build([]),filename:file,id:'data-v-mobile',scoped:!!style.scoped}).code)
  }
  return output.join('\n')
}
function rules(css:string,mobile=false){
  const result:any[]=[]
  postcss.parse(css).walkRules(rule=>{
    if(mobile){let parent=rule.parent,found=false;while(parent){if(parent.type==='atrule'&&parent.name==='media'&&parent.params.replaceAll(' ','')==='(max-width:760px)')found=true;parent=parent.parent}if(!found)return}
    const declarations:Record<string,string>={}
    rule.each(node=>{if(node.type==='decl')declarations[node.prop]=node.value})
    result.push({selectorText:rule.selector,style:{getPropertyValue:(key:string)=>declarations[key]||'',...declarations}})
  })
  return result
}
const mobileRules=(css:string)=>rules(css,true)
test('contact columns and group navigation collapse at the same mobile breakpoint as mail',async()=>{
  for(const file of ['MailAddressBook.vue']){
    const rules=mobileRules(await styles(file))
    assert.ok(rules.some(rule=>rule.style?.getPropertyValue('grid-template-columns')?.replaceAll(' ','')==='repeat(1,minmax(0,1fr))'),file)
  }
  const source=readFileSync(new URL('../app/components/HubContacts.vue',import.meta.url),'utf8')
  assert.match(source,/grid-cols-1/);assert.match(source,/min-\[761px\]:grid-cols-2/)
})
test('mobile contact inputs avoid automatic zoom and photo close has a touch-sized target',async()=>{
  const css=await styles('MailAddressBook.vue'),rules=mobileRules(css)
  assert.ok(rules.some(rule=>rule.selectorText?.includes('.addressbook-search input')&&rule.style?.getPropertyValue('font-size').includes('--text-base')))
  const compiled=postcss.parse(css)
  let close=false
  compiled.walkRules(rule=>{if(rule.selector.includes('.contact-photo-close')){const values:Record<string,string>={};rule.walkDecls(d=>{values[d.prop]=d.value});if(values['min-width']?.includes('11')&&values['min-height']?.includes('11'))close=true}})
  assert.ok(close,'photo close retains eleven quarter-rem units (44px at default spacing)')
  assert.ok(rules.some(rule=>rule.selectorText?.includes('.contact-photo-dialog')&&rule.style?.getPropertyValue('max-height')?.includes('100dvh')))
})
test('photo scroll lock targets only body while a photo is open, never hides the document',async()=>{
  const css=await styles('MailAddressBook.vue')
  assert.ok(css.includes('body:has(.contact-photo-dialog[open])'))
  const rule=rules(css).find((rule:any)=>rule.selectorText==='body:has(.contact-photo-dialog[open])')
  assert.equal(rule?.style.overflow,'hidden');assert.equal(rule?.style.display,undefined)
})

test('shared Tailwind theme keeps finite motion and mobile control sizing',async()=>{
  const theme=readFileSync(new URL('../app/assets/ui.css',import.meta.url),'utf8')
  assert.match(theme,/hub-content-arrive 200ms/)
  assert.match(theme,/max-\[760px\]:min-h-11 max-\[760px\]:text-base/)
  assert.doesNotMatch(theme,/infinite|animation-fill-mode/)
  const config=readFileSync(new URL('../nuxt.config.ts',import.meta.url),'utf8')
  assert.doesNotMatch(config,/release-polish\.css/)
  const compiler=await compile(theme,{base:fileURLToPath(new URL('../app/assets',import.meta.url)),onDependency:()=>{}})
  const css=compiler.build(['hub-workspace','animate-hub-content-arrive'])
  assert.match(css,/font-size: var\(--text-base\)/)
  assert.match(css,/animation: var\(--animate-hub-content-arrive\)/)
})
