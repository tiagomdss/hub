import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { runInNewContext } from 'node:vm'
import { parse, compileScript, compileTemplate } from '@vue/compiler-sfc'
import { ref, computed } from 'vue'

const source = readFileSync(new URL('../app/components/HubProfileMenu.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)

async function setup(account: string, response?: object, fail = false) {
  let mount: (() => Promise<void>) | undefined
  const events: string[] = []
  const requests: { url: string; options: { retry: number } }[] = []
  const context = {
    ref, computed,
    defineProps: () => ({ account }),
    defineEmits: () => (event: string) => events.push(event),
    onMounted: (callback: () => Promise<void>) => { mount = callback },
    $fetch: async (url: string, options: { retry: number }) => {
      requests.push({ url, options })
      if (fail) throw new Error('Unavailable')
      return response
    },
  }
  const script = stripTypeScriptTypes(descriptor.scriptSetup!.content)
  const state = runInNewContext(`${script}\n;({ name, initials, photo, items, onPhotoError })`, context)
  await mount!()
  return { state, events, requests }
}

test('profile menu compiles with Nuxt UI components and accessible responsive styling', () => {
  const script = compileScript(descriptor, { id: 'profile-menu' })
  const template = compileTemplate({
    source: descriptor.template!.content, filename: 'HubProfileMenu.vue', id: 'profile-menu',
    compilerOptions: { bindingMetadata: script.bindings },
  })
  assert.deepEqual(template.errors, [])
  for (const component of ['UDropdownMenu', 'UAvatar', 'UButton']) assert.ok(source.includes(`<${component}`))
  assert.match(source, /:aria-label="'Menu da conta: ' \+ name"/)
  assert.match(source, /:content="\{ align: 'end', sideOffset: 10, collisionPadding: 12 \}"/)
  assert.match(source, /min-h-11 min-w-11/)
  assert.match(source, /max-w-\[calc\(100vw-24px\)\]/)
  assert.match(source, /motion-reduce:animate-none/)
  assert.match(source, /var\(--surface\)|hub-ui-menu/)
  assert.doesNotMatch(source, /document\.|addEventListener|<style/)
})

test('authenticated profile and photo fallback end at initials without retry loops', async () => {
  const { state, requests } = await setup('test@example.invalid', {
    name: 'Pessoa Teste', photo: '/primary-test.jpg', fallbackPhoto: '/fallback-test.jpg',
  })
  assert.equal(requests.length, 1)
  assert.equal(requests[0]!.url, '/api/hub/profile')
  assert.equal(requests[0]!.options.retry, 0)
  assert.equal(state.name.value, 'Pessoa Teste')
  assert.equal(state.initials.value, 'PT')
  assert.equal(state.photo.value, '/primary-test.jpg')
  state.onPhotoError()
  assert.equal(state.photo.value, '/fallback-test.jpg')
  state.onPhotoError()
  assert.equal(state.photo.value, undefined)
  state.onPhotoError()
  assert.equal(state.photo.value, undefined)
})

test('missing or failed profile preserves account identity and safe initials', async () => {
  for (const fail of [false, true]) {
    const { state } = await setup('test.person@example.invalid', { name: '', photo: null }, fail)
    assert.equal(state.name.value, 'test.person')
    assert.equal(state.initials.value, 'TP')
    assert.equal(state.photo.value, undefined)
  }
  assert.equal((await setup('', {}, true)).state.name.value, 'Minha conta')
  const { state } = await setup('test@example.invalid', { photo: '/same.jpg', fallbackPhoto: '/same.jpg' })
  state.onPhotoError()
  assert.equal(state.photo.value, undefined)
})

test('menu selection emits only the existing settings and logout events', async () => {
  const { state, events } = await setup('test@example.invalid', {})
  assert.equal(state.items.value[0][0].type, 'label')
  assert.equal(state.items.value[0][0].label, 'test@example.invalid')
  state.items.value[1][0].onSelect()
  state.items.value[1][1].onSelect()
  assert.deepEqual(events, ['settings', 'logout'])
})
