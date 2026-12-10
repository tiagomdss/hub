import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readHubModules,moduleForApi} from '../shared/hub-modules.ts'
import {readFileSync} from 'node:fs'
test('mail/calendar/contacts ship together and optional modules fail closed',()=>{
  assert.deepEqual(readHubModules(undefined),{mail:true,calendar:true,contacts:true,chat:false,calls:false,files:false,pst:false})
  assert.equal(readHubModules({chat:'false',calls:'true'}).calls,false)
  for(const value of [1,'1','yes','TRUE',{},[]])assert.equal(readHubModules({chat:value}).chat,false)
  assert.equal(readHubModules({chat:'true',calls:'false'}).chat,true)
  assert.equal(readHubModules({chat:true,calls:true}).calls,true)
  assert.equal(readHubModules({files:'true',pst:true}).files,true)
  assert.equal(readHubModules({files:'true',pst:true}).pst,true)
  for(const value of [1,'1','yes','TRUE',{},[]]){
    assert.equal(readHubModules({files:value,pst:value}).files,false)
    assert.equal(readHubModules({files:value,pst:value}).pst,false)
  }
})

test('parked file and PST modules have navigation, rendering and background guards',()=>{
  const app=readFileSync(new URL('../app/app.vue',import.meta.url),'utf8')
  assert.match(app,/v-if="modules\.pst"[^>]*aria-label="Arquivo PST"/)
  assert.match(app,/v-if="modules\.files&&connected"[^>]*aria-label="Arquivos"/)
  assert.match(app,/<LazyHubFiles v-if="modules\.files&&connected/)
  assert.match(app,/<LazyHubPst v-if="modules\.pst&&/)
  const plugin=readFileSync(new URL('../server/plugins/office-smb.ts',import.meta.url),'utf8')
  assert.match(plugin,/if\(!hubModules\(\)\.files\)return/)
})
test('chat and call API namespaces are independently classified, not query parameters or core routes',()=>{
  for(const path of ['/api/chat','/api/chat/','/api/chat/read','/api/chat/notifications?room=x','/API/CHAT/realtime','/api/%63hat/delivery'])assert.equal(moduleForApi(path),'chat')
  for(const path of ['/api/chat/call','/api/chat/calls/','/api/chat/ring'])assert.equal(moduleForApi(path),'calls')
  for(const path of ['/api/files','/api/files/details','/api/office-local/session','/API/%66iles/unified'])assert.equal(moduleForApi(path),'files')
  for(const path of ['/api/calendar','/api/directory','/api/mail','/api/hub/profile','/api/chatty','/api/mail?next=/api/chat','/chat'])assert.equal(moduleForApi(path),null)
})
