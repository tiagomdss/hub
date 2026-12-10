import assert from 'node:assert/strict'
import { test } from 'node:test'
import { externalAppsForAccount, resolveExternalAppsRequest } from '../server/utils/hub-external-apps.ts'

const ana = 'ana@equipe.example.test', leo = 'leo@equipe.example.test'
const site = 'https://app.example.test', hub = 'https://hub.example.test'
const entry = { id:'catalogo', label:'Catálogo', url:site + '/inicio' }
const config = { enabled:true, accounts:ana, origins:site, embedOrigins:site, catalog:[entry] }
const base = { ...entry, description:'', icon:'globe', mode:'new-tab' }
const lookup = (email: unknown, query: Record<string,unknown>, c: Parameters<typeof resolveExternalAppsRequest>[1] = config) =>
  resolveExternalAppsRequest(email, c, hub, query)

test('disabled, unconfigured and malformed private configuration fail closed', () => {
  for (const c of [undefined, {}, { ...config, enabled:false }, { ...config, enabled:'false' },
    { ...config, enabled:'1' }, { ...config, accounts:'' }, { ...config, origins:'' },
    { ...config, catalog:'' }, { ...config, catalog:'{bad json' }, { ...config, catalog:{} },
    { ...config, catalog:Array(65).fill(entry) }]) assert.deepEqual(resolveExternalAppsRequest(ana, c, hub, {}), { apps:[] })
})

test('only the exact fully qualified authenticated account is eligible', () => {
  for (const wrong of [null, undefined, '', 'ana', 'ana@equipe', 'ana@outro.example.test',
    's.ana@equipe.example.test', 'ana+alias@equipe.example.test', ana+'\n', ana+'@outro.test', '*@equipe.example.test']) {
    assert.deepEqual(lookup(wrong, {}), { apps:[] })
    assert.equal(lookup(wrong, {id:entry.id}), null)
  }
  assert.deepEqual(lookup(ana.toUpperCase(), {}), { apps:[base] })
  assert.deepEqual(lookup(ana, { id:entry.id }, { ...config, enabled:'true', catalog:JSON.stringify([entry]) }), { apps:[base] })
  for (const accounts of ['*', 'equipe.example.test', 'ana', ana+',*', [ana, false]]) {
    assert.deepEqual(lookup(ana, {}, { ...config, accounts }), { apps:[] })
  }
})

test('per-entry account scope may narrow global eligibility, but cannot expand it or leak identities', () => {
  const item = { ...entry, accounts:[ana.toUpperCase()], icon:'book', description:'Portal de homologação' }
  const c = { ...config, accounts:[ana, leo], catalog:[item] }
  assert.deepEqual(lookup(ana, {}, c), { apps:[{ ...base, description:item.description, icon:'book' }] })
  assert.deepEqual(lookup(leo, {}, c), { apps:[] })
  assert.equal(lookup(leo, { id:entry.id }, c), null)
  assert.equal(lookup(ana, { id:entry.id }, { ...c, accounts:leo }), null)
  for (const accounts of [[], [ana, '*'], null, {}, ana]) {
    assert.deepEqual(lookup(ana, {}, { ...c, catalog:[{...entry, accounts}] }), { apps:[] })
  }
  assert.deepEqual(lookup(ana, {}, { ...c, catalog:[{...entry, account:[leo]}] }), { apps:[] })
})

test('destinations accept only fixed HTTPS paths under the approved exact origin/port', () => {
  for (const url of ['http://app.example.test/', 'javascript:void(0)', '//app.example.test/',
    'https://one.app.example.test/', 'https://app.example.test.other.test/', site+':8443/',
    'https://usuario:senha@app.example.test/', site+'?q=valor', site+'#frag',
    site+'/p/{user}', site+'/p/%40', site+'/p/../destino', site+'\\outro.test',
    site+'/a\nb', '/caminho', '', false]) {
    assert.deepEqual(lookup(ana, {}, { ...config, catalog:[{...entry, url}] }), { apps:[] })
  }
  for (const origins of ['*', '*.example.test', site+'/pasta', site+'?x=1', site+',*']) {
    assert.deepEqual(lookup(ana, {}, { ...config, origins }), { apps:[] })
  }
  assert.deepEqual(lookup(ana, {}, { ...config, origins:'https://APP.EXAMPLE.TEST:443/' }), { apps:[base] })
})

test('internal viewing needs explicit app, frame origin and separate canonical Hub origin', () => {
  const embed = { ...config, catalog:[{...entry, mode:'embed', icon:'pen'}] }
  assert.equal(externalAppsForAccount(ana, embed, hub)[0]?.mode, 'embed')
  for (const publicOrigin of [site, site+'/', undefined, '', hub+'/bad', 'http://hub.example.test']) {
    assert.equal(externalAppsForAccount(ana, embed, publicOrigin)[0]?.mode, 'new-tab')
  }
  for (const frames of ['', '*', 'https://outro.example.test', site+'/inicio']) {
    assert.equal(externalAppsForAccount(ana, { ...embed, embedOrigins:frames }, hub)[0]?.mode, 'new-tab')
  }
  assert.deepEqual(lookup(ana, {}, { ...embed, origins:'' }), {apps:[]})
  assert.equal(externalAppsForAccount(ana, config, hub)[0]?.mode, 'new-tab')
  assert.equal(externalAppsForAccount(ana, {...embed, hubOrigin:hub}, '')[0]?.mode, 'embed')
  assert.equal(externalAppsForAccount(ana, {...embed, hubOrigin:hub}, hub)[0]?.mode, 'embed')
  assert.equal(externalAppsForAccount(ana, {...embed, hubOrigin:site}, hub)[0]?.mode, 'new-tab')
  assert.equal(externalAppsForAccount(ana, {...embed, hubOrigin:hub}, 'invalid')[0]?.mode, 'new-tab')
})

test('filters ambiguous ids, unknown modes, unsafe metadata and native app names', () => {
  const duplicate = {...entry, id:'duplicado'}
  const invalid = [
    { ...entry, id:'mail' }, { ...entry, id:'correio' }, { ...entry, id:'-teste' }, { ...entry, id:'a'.repeat(49) },
    { ...entry, id:'forbidden', label:'<i>Nome</i>' }, { ...entry, id:'unknown', mode:'proxy' },
    { ...entry, id:'bad', description:'nome\u202e' }, { ...entry, id:'blank', label:' ' },
    { ...entry, id:'unexpected', secret:'never-expose' }, duplicate, { ...duplicate, accounts:[leo] },
  ]
  assert.deepEqual(lookup(ana, {}, { ...config, catalog:[...invalid, {...entry, icon:'https://icon.example.test/a.svg'}] }), { apps:[base] })
  assert.equal(lookup(ana, {id:duplicate.id}, { ...config, catalog:invalid }), null)
})

test('direct lookup resolves only the authorized id and accepts no client overrides', () => {
  assert.deepEqual(lookup(ana, {id:entry.id}), { apps:[base] })
  for (const query of [{id:'outro'}, {id:'mail'}, {id:''}, {id:['catalogo','outro']},
    {id:entry.id, email:ana}, {url:site}, {id:entry.id, mode:'embed'}]) {
    assert.equal(lookup(ana, query), null)
  }
  assert.equal(lookup(leo, {id:entry.id}), lookup(ana, {id:'outro'}))
})
