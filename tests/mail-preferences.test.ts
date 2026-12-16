import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mailPreferenceDefaults,validateMailPreferences} from '../shared/mail-preferences.ts'
test('accepts only known boolean preferences',()=>{
  assert.deepEqual(validateMailPreferences(mailPreferenceDefaults),mailPreferenceDefaults)
  assert.throws(()=>validateMailPreferences({...mailPreferenceDefaults,compact:'yes'}))
  assert.throws(()=>validateMailPreferences({...mailPreferenceDefaults,user:'someone'}))
  assert.throws(()=>validateMailPreferences({}))
})
test('hideRead defaults to off for existing accounts without resetting their other settings',()=>{
 const {hideRead,...legacy}={...mailPreferenceDefaults,grouped:true,compact:true,windowedMail:true}
 assert.equal(hideRead,false)
 assert.deepEqual(validateMailPreferences(legacy),{...legacy,hideRead:false})
 assert.deepEqual(validateMailPreferences({...legacy,hideRead:true}),{...legacy,hideRead:true})
 for(const invalid of ['false',1,null,undefined])assert.throws(()=>validateMailPreferences({...legacy,hideRead:invalid}))
})
