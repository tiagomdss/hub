import test from 'node:test'
import assert from 'node:assert/strict'
import {versionOf,vacationSettings,vacationPayload,buildMailRule} from '../server/utils/mail-preference-tools.ts'
test('versions are stable under object key ordering, not rule ordering',()=>{
  assert.equal(versionOf({a:1,b:2}),versionOf({b:2,a:1}))
  assert.notEqual(versionOf([{a:1},{a:2}]),versionOf([{a:2},{a:1}]))
})
test('vacation converts UTC dates and restricts enabled intervals',()=>{
  const base={enabled:true,message:'Ausente',start:'2026-12-20T12:00:00.000Z',end:'2027-01-05T12:00:00.000Z',confirmed:true,version:'a'.repeat(64)}
  assert.equal(vacationPayload(base)[2]?._content,'20261220120000Z')
  for(const mutation of [{message:''},{end:base.start},{start:''},{start:'2026-02-30T12:00:00.000Z'},{confirmed:false}])assert.throws(()=>vacationPayload({...base,...mutation}))
  assert.equal(vacationSettings({prefs:{pref:[{name:'zimbraPrefOutOfOfficeReplyEnabled',_content:'TRUE'},{name:'zimbraPrefOutOfOfficeFromDate',_content:'20261220120000Z'}]}}).start,'2026-12-20T12:00:00Z')
})
test('new rules contain only a header condition, file-into and stop',()=>{
  const rule=buildMailRule({name:'Financeiro',field:'subject',value:'Nota fiscal'},'/Financeiro')
  assert.equal(rule.name,'Hub · Financeiro')
  assert.equal(rule.filterTests.headerTest[0]?.header,'Subject')
  assert.equal(rule.filterActions.actionFileInto[0]?.folderPath,'/Financeiro')
  assert.equal('actionRedirect' in rule.filterActions,false)
  assert.equal('actionDiscard' in rule.filterActions,false)
  assert.throws(()=>buildMailRule({name:'a',field:'from',value:'a\nb'},'/Financeiro'))
})
