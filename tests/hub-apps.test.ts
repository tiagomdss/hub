import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readHubModules} from '../shared/hub-modules.ts'
import {availableHubApps,hubApps,resolveHubApp} from '../shared/hub-apps.ts'

test('only enabled apps can be seen or reached from a hash; known deep links remain stable',()=>{
  const core=readHubModules(undefined), all=readHubModules({chat:true,files:true,pst:true})
  assert.deepEqual(availableHubApps(core).map(a=>a.id),['mail','calendar','contacts'])
  for(const app of hubApps){
    assert.equal(resolveHubApp(app.hash,all).id,app.id)
    assert.equal(resolveHubApp(app.hash,core).id,core[app.id]?app.id:'mail')
  }
  assert.equal(resolveHubApp('#does-not-exist',all).id,'mail')
  assert.equal(new Set(hubApps.map(a=>a.hash)).size,hubApps.length)
})
