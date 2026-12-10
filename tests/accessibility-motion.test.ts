import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('reduced motion preserves finite completion instead of cancelling all effects',()=>{
  const css=readFileSync(new URL('../app/assets/accessibility.css',import.meta.url),'utf8')
  const rule=css.slice(css.indexOf(':root:is('))
  assert.match(rule,/animation-duration:1ms!important/)
  assert.match(rule,/animation-iteration-count:1!important/)
  assert.match(rule,/transition-duration:1ms!important/)
  assert.doesNotMatch(rule,/animation:none|transition:none/)
})

test('mail preference and system motion reduction use the same completion-safe policy',()=>{
  const css=readFileSync(new URL('../app/assets/accessibility.css',import.meta.url),'utf8')
  assert.match(css,/data-mail-animations=false/)
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/)
  assert.match(css,/animation-delay:0ms!important/)
  assert.match(css,/transition-delay:0ms!important/)
  assert.match(css,/not\(\[data-interface-recovery=true\]\)/)
  for(const name of ['mail-refinements.css','mail-signatures.css']){
    const other=readFileSync(new URL('../app/assets/'+name,import.meta.url),'utf8')
    assert.doesNotMatch(other,/\*,\*::before,\*::after\{[^}]*animation:none!important/)
    assert.doesNotMatch(other,/data-mail-animations=false/)
  }
})

test('recovery mode is applied to the root without mutating stored settings',()=>{
  const source=readFileSync(new URL('../app/composables/useHubAccessibility.ts',import.meta.url),'utf8')
  assert.match(source,/root\.dataset\.interfaceRecovery=String\(recovery\)/)
  assert.doesNotMatch(source,/preferences\.value\.[a-zA-Z]+\s*=/)
})
