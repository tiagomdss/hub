import {test} from 'node:test'
import assert from 'node:assert/strict'
import {preferencesJson,preferenceValue} from '../server/utils/soap-preferences.ts'
import {forwardingSettings} from '../server/utils/mail-forwarding.ts'
test('encodes JSON preference writes as _attrs, not XML pref list',()=>{
  assert.deepEqual(preferencesJson({pref:[{name:'zimbraPrefMailForwardingAddress',_content:'guest@example.com'},{name:'zimbraPrefMailLocalDeliveryDisabled',_content:'FALSE'}]}),{_attrs:{zimbraPrefMailForwardingAddress:'guest@example.com',zimbraPrefMailLocalDeliveryDisabled:'FALSE'}})
  assert.deepEqual(preferencesJson({pref:[{name:'x',_content:'one'},{name:'x',_content:'two'}]}),{_attrs:{x:['one','two']}})
})
test('reads supported JSON map and XML-style preference responses',()=>{
  for(const response of [{_attrs:{key:'value'}},{pref:{_attrs:{key:'value'}}},{prefs:{_attrs:{key:'value'}}},{pref:[{name:'key',_content:'value'}]}])assert.equal(preferenceValue(response,'key'),'value')
  assert.equal(preferenceValue({},'key'),'')
  assert.equal(forwardingSettings({_attrs:{zimbraPrefMailForwardingAddress:'guest@example.com'}}).enabled,true)
})
