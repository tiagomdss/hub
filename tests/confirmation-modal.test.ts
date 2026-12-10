import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'
import { ref, shallowRef } from 'vue'

const read = (name: string) => readFileSync(new URL('../app/components/' + name + '.vue', import.meta.url), 'utf8')

test('Nuxt UI modal roots do not receive an incompatible outer Vue transition', () => {
  const app = readFileSync(new URL('../app/app.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(app, /<Transition\b[^>]*>\s*<(?:HubSettings|MailActionConfirm)\b/)
  assert.match(app, /<HubSettings v-if="showSignatureSettings && connected"/)
})

test('confirmation components compile, use local UModal portal and no legacy CSS or keyboard trap', () => {
  for (const name of ['MailActionConfirm', 'HubDialogHost']) {
    const source = read(name)
    const { descriptor } = parse(source)
    const script = compileScript(descriptor, { id: name })
    assert.deepEqual(compileTemplate({
      source: descriptor.template!.content, filename: name + '.vue', id: name,
      compilerOptions: { bindingMetadata: script.bindings },
    }).errors, [])
    assert.doesNotMatch(source, /<style|@keydown|querySelectorAll/)
  }
  const source = read('MailActionConfirm')
  assert.match(source, /<UModal/)
  assert.match(source, /:portal="false"/)
  assert.match(source, /:close="false"/)
  assert.match(source, /:title="title"/)
  assert.match(source, /:description="description"/)
  assert.match(source, /if \(!value\) answer\(false\)/)
  assert.match(source, /type="button"/)
  assert.match(source, /Nada será excluído permanentemente/)
})

test('only explicit confirmation emits true, duplicate answers are ignored, cancel receives focus', async () => {
  for (const confirmed of [false, true]) {
    const events: unknown[][] = []
    let beforeMount: () => void = () => {}
    let beforeUnmount: () => void = () => {}
    let focused = 0
    class Element { isConnected = true; focus() { focused++ } }
    const origin = new Element()
    const state = runInNewContext(stripTypeScriptTypes(parse(read('MailActionConfirm')).descriptor.scriptSetup!.content) +
      '\n;({ answer, cancel, focusCancel, restoreFocus })', {
      ref, defineProps: () => ({}), withDefaults: () => ({}),
      defineEmits: () => (...args: unknown[]) => events.push(args),
      onBeforeMount: (fn: () => void) => { beforeMount = fn },
      onBeforeUnmount: (fn: () => void) => { beforeUnmount = fn },
      HTMLElement: Element, document: { activeElement: origin },
      nextTick: (fn: () => void) => Promise.resolve().then(fn),
    })
    beforeMount()
    let cancelFocused = false
    state.cancel.value = { $el: { focus() { cancelFocused = true } } }
    let prevented = false
    state.focusCancel({ preventDefault() { prevented = true } })
    assert.equal(prevented && cancelFocused, true)
    assert.deepEqual(events, [])
    state.answer(confirmed)
    state.answer(!confirmed)
    assert.deepEqual(events, [['answer', confirmed]])
    beforeUnmount()
    assert.equal(focused, 0)
    await Promise.resolve()
    assert.equal(focused, 1)
    origin.isConnected = false
    state.restoreFocus()
    await Promise.resolve()
    assert.equal(focused, 1)
  }
})

test('host excludes its local portal, restores prior inert and invalidates stale async openings', async () => {
  class Element { inert = false; isConnected = true }
  const host = new Element()
  const shell = new Element()
  const existing = new Element()
  existing.inert = true
  const pending = ref<object | null>({})
  let watchCallback: (value: unknown) => Promise<void> = async () => {}
  let unmount: () => void = () => {}
  const answers: boolean[] = []
  const ticks: (() => void)[] = []
  const state = runInNewContext(stripTypeScriptTypes(parse(read('HubDialogHost')).descriptor.scriptSetup!.content) +
    '\n;({ host, finish })', {
    ref: shallowRef, HTMLElement: Element, document: { body: { children: [shell, existing, host] } },
    useNuxtApp: () => ({ $hubDialog: { pending, answer(value: boolean) { answers.push(value); pending.value = null } } }),
    watch: (_: unknown, callback: typeof watchCallback, options: { immediate: boolean }) => {
      assert.equal(options.immediate, true)
      watchCallback = callback
    },
    nextTick: () => new Promise<void>(resolve => ticks.push(resolve)),
    onBeforeUnmount: (fn: () => void) => { unmount = fn },
  })
  state.host.value = host
  const stale = watchCallback(pending.value)
  const current = watchCallback(pending.value)
  ticks.splice(0).forEach(resolve => resolve())
  await Promise.all([stale, current])
  assert.equal(host.inert, false)
  assert.equal(shell.inert, true)
  state.finish(false)
  assert.equal(shell.inert, false)
  assert.equal(existing.inert, true)
  assert.deepEqual(answers, [false])
  pending.value = {}
  const opening = watchCallback(pending.value)
  unmount()
  ticks.splice(0).forEach(resolve => resolve())
  await opening
  assert.equal(shell.inert, false)
  assert.equal(existing.inert, true)
  assert.deepEqual(answers, [false, false])
})
