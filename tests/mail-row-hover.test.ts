import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('Nuxt UI row actions retain the hover hook and horizontal layout',()=>{
  const component=readFileSync(new URL('../app/components/MailRowActions.vue',import.meta.url),'utf8')
  const css=readFileSync(new URL('../app/assets/mail-modern.css',import.meta.url),'utf8')
  assert.match(component,/class="message-quick-actions flex[^\"]*flex-row/)
  assert.doesNotMatch(component,/flex-col/)
  assert.match(css,/\.mail-select-row:hover \.message-quick-actions/)
  assert.match(css,/\.mail-select-row:focus-within \.message-quick-actions/)
  assert.match(css,/@media\(hover:none\)/)
  assert.match(css,/prefers-reduced-motion:reduce/)
})
