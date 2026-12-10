import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mailPreferenceDefaults,validateMailPreferences} from '../shared/mail-preferences.ts'
test('accepts only known boolean preferences',()=>{
  assert.deepEqual(validateMailPreferences(mailPreferenceDefaults),mailPreferenceDefaults)
  assert.throws(()=>validateMailPreferences({...mailPreferenceDefaults,compact:'yes'}))
  assert.throws(()=>validateMailPreferences({...mailPreferenceDefaults,user:'someone'}))
  assert.throws(()=>validateMailPreferences({}))
})
