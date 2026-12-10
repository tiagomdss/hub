import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import postcss from 'postcss'
import {mailResponsiveCss} from '../app/utils/mail-responsive.ts'

test('narrow email adaptation remains inside the iframe and preserves its sandbox',()=>{
  const source=readFileSync(new URL('../app/components/MailBody.vue',import.meta.url),'utf8')
  assert.match(source,/\$\{mailResponsiveCss\}<\/style>/)
  assert.match(source,/script-src 'none'/)
  assert.match(source,/sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"/)
  assert.doesNotMatch(mailResponsiveCss,/overflow(?:-x)?:\s*hidden/)
})

test('only narrow readers override authored image and table dimensions',()=>{
  const css=postcss.parse(mailResponsiveCss)
  const media=css.first!
  assert.equal(media.type,'atrule')
  assert.equal((media as postcss.AtRule).params,'(max-width: 640px)')
  const rules:Record<string,Record<string,{value:string;important:boolean}>>={}
  css.walkRules(rule=>{
    assert.equal(rule.parent,media)
    rules[rule.selector]={}
    rule.walkDecls(declaration=>{rules[rule.selector][declaration.prop]={value:declaration.value,important:!!declaration.important}})
  })
  assert.deepEqual(rules['body img']['max-width'],{value:'100%',important:true})
  assert.deepEqual(rules['body img'].height,{value:'auto',important:true})
  assert.deepEqual(rules['body table'].width,{value:'100%',important:true})
  assert.equal(rules['body :is(td,th)']['overflow-wrap'].value,'anywhere')
})
