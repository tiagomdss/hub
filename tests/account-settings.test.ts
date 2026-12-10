import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultAccountSettings,validateAccountSettings} from '../shared/account-settings.ts'
import {migrateLocalSettings} from '../shared/settings-migration.ts'
test('validates and copies all persistent settings without sharing mutable defaults',()=>{
  const data=defaultAccountSettings();data.folders.favorites=['2','2','10'];data.templates=[{id:'test-model',name:'Saudação',subject:'Olá',text:'Bom dia'}]
  const parsed=validateAccountSettings(data)
  assert.deepEqual(parsed.folders.favorites,['2','10']);assert.equal(parsed.templates[0]?.text,'Bom dia')
  assert.deepEqual(defaultAccountSettings().folders.favorites,[])
})
test('rejects unexpected fields, invalid types, oversized templates and unsafe folder ids',()=>{
  for(const patch of [{theme:'invalid'},{calendar:{enabled:'yes',desktop:false,fallbackMinutes:10}},{folders:{favorites:['10 OR in:all'],collapsed:[],sort:true}},{templates:[{id:'a',name:'X',subject:'',text:'a'.repeat(50001)}]},{account:'someone'}])assert.throws(()=>validateAccountSettings({...defaultAccountSettings(),...patch}))
})
test('imports account-scoped templates and legacy UI settings without accepting another account',()=>{
  const source={'ntl-hub-theme':'dark','ntl-hub-accessibility':JSON.stringify({largeText:true}),'hub-calendar-preferences':JSON.stringify({enabled:false}), 'ntl-mail-templates:me@example.com':JSON.stringify([{id:'my-template',name:'Meu modelo',subject:'Olá',text:'Mensagem'}]),'ntl-mail-templates:other@example.com':JSON.stringify([{id:'foreign',name:'Outro',subject:'',text:'Privado'}])}
  const migrated=migrateLocalSettings(source,'me@example.com')
  assert.equal(migrated.theme,'dark');assert.equal(migrated.accessibility.largeText,true);assert.equal(migrated.calendar.enabled,false);assert.equal(migrated.templates[0]?.id,'my-template')
  assert.equal(migrateLocalSettings(source,'nobody@example.com').templates.length,0)
  assert.equal(source['ntl-hub-theme'],'dark')
})
test('one malformed legacy group does not prevent migration of valid settings',()=>{
  const data=migrateLocalSettings({'ntl-hub-theme':'light','ntl-hub-accessibility':'broken','hub-calendar-preferences':JSON.stringify({enabled:false})},'me@example.com')
  assert.equal(data.theme,'light');assert.equal(data.calendar.enabled,false)
})
