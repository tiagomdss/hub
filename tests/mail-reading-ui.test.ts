import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'
import * as Vue from 'vue'
import { renderToString } from 'vue/server-renderer'
import { JSDOM } from 'jsdom'
import { readingTokens, readingField } from '../shared/mail-reading.ts'

function component(name: string) {
  const source = readFileSync(new URL(`../app/components/${name}.vue`, import.meta.url), 'utf8')
  const { descriptor, errors } = parse(source)
  assert.deepEqual(errors, [])
  compileScript(descriptor, { id: name })
  const template = compileTemplate({
    source: descriptor.template!.content, filename: `${name}.vue`, id: name,
    compilerOptions: { mode: 'function' },
  })
  assert.deepEqual(template.errors, [])
  assert.equal(descriptor.styles.length, 0)
  const render = new Function('Vue', template.code)(Vue)
  return { source, script: descriptor.scriptSetup!.content, render }
}

const settings = component('MailReadingSettings')
const reading = component('MailReadingText')

async function documentFor(render: any, state: object) {
  const app = Vue.createSSRApp({ setup: () => state, render })
  app.component('UButton', Vue.defineComponent({
    setup(_, { attrs, slots }) { return () => Vue.h('button', attrs, slots.default?.()) },
  }))
  app.component('UIcon', Vue.defineComponent({
    setup(_, { attrs }) { return () => Vue.h('span', attrs) },
  }))
  return new JSDOM(await renderToString(app)).window.document
}

test('reading settings preserve all preference transitions and accessible selection', async () => {
  const preferences = Vue.ref({ plainReading: false, visualReading: true, organizedReading: true })
  const state = runInNewContext(`${stripTypeScriptTypes(settings.script)}\n;({ active, options, select })`, {
    computed: Vue.computed,
    useMailPreferences: () => ({ preferences, update: (key: keyof typeof preferences.value, value: boolean) => { preferences.value[key] = value } }),
  })
  for (const id of ['plain', 'simplified', 'visual']) {
    state.select(id)
    assert.equal(state.active.value, id)
    assert.deepEqual(preferences.value, { plainReading: id === 'plain', visualReading: id === 'visual', organizedReading: id !== 'plain' })
    const doc = await documentFor(settings.render, state)
    const buttons = [...doc.querySelectorAll('button')]
    assert.equal(buttons.length, 3)
    assert.equal(buttons.filter(button => button.getAttribute('aria-pressed') === 'true').length, 1)
    assert.ok(buttons.every(button => button.type === 'button'))
    assert.equal(doc.querySelector('[role="group"]')?.getAttribute('aria-label'), 'Escolha do estilo de leitura')
    assert.ok(doc.querySelector('button[aria-pressed="true"]')?.textContent?.includes(state.options.find((option: { id: string }) => option.id === id).name))
  }
  assert.match(settings.source, /min-\[621px\]:grid-cols-3/)
  assert.match(settings.source, /focus-visible:outline/)
  assert.match(settings.source, /motion-reduce:transition-none/)
})

test('reading renders hostile text literally and preserves safe external link attributes in both modes', async () => {
  const text = '<img src=x onerror=alert(1)>\nlinha\n\nLocal: https://example.com/local\n\nhttps://user:password@example.com javascript:alert(1) ana@example.com\n\n--Convite original--'
  for (const visual of [false, true]) {
    const script = reading.script.replace(/^import .*$/m, '')
    const state = runInNewContext(`${stripTypeScriptTypes(script)}\n;({ paragraphs, linkClass })`, {
      computed: Vue.computed, defineProps: () => ({ text, visual }), readingTokens, readingField,
    })
    const doc = await documentFor(reading.render, { ...state, visual, readingTokens })
    assert.equal(doc.querySelector('img, script'), null)
    assert.ok(doc.body.textContent?.includes('<img src=x onerror=alert(1)>\nlinha'))
    assert.ok(doc.body.textContent?.includes('https://user:password@example.com'))
    const links = [...doc.querySelectorAll('a')]
    assert.deepEqual(links.map(link => link.getAttribute('href')), ['https://example.com/local', 'mailto:ana@example.com'])
    for (const link of links) {
      assert.equal(link.target, '_blank')
      assert.equal(link.rel, 'noopener noreferrer')
      assert.equal(link.getAttribute('referrerpolicy'), 'no-referrer')
    }
    assert.equal(doc.querySelectorAll('.reading-field').length, visual ? 1 : 0)
    assert.equal(doc.querySelectorAll('.reading-divider').length, 1)
  }
  assert.doesNotMatch(reading.source, /v-html/)
  assert.match(reading.source, /whitespace-pre-wrap/)
  assert.match(reading.source, /overflow-wrap:anywhere/)
  assert.match(reading.source, /min-\[501px\]:grid-cols-\[112px_minmax\(0,1fr\)\]/)
})
