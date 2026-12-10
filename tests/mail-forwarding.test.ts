import {test} from 'node:test'
import assert from 'node:assert/strict'
import {forwardingSettings,forwardingPayload} from '../server/utils/mail-forwarding.ts'
const base={confirmed:true,enabled:true,addresses:'one@example.com, TWO@example.com;one@example.com',version:'a'.repeat(64)}
test('forwarding deduplicates recipients and always keeps original copy',()=>{
  const value=forwardingPayload(base,'me@example.com')
  assert.equal(value[0]!._content,'one@example.com,two@example.com')
  assert.equal(value[1]!._content,'FALSE')
  assert.equal(forwardingPayload({...base,enabled:false},'me@example.com')[0]!._content,'')
})
test('rejects self forwarding, malformed addresses, missing consent and oversized lists',()=>{
  for(const change of [{addresses:'me@example.com'},{addresses:'bad'},{confirmed:false},{addresses:''},{addresses:Array.from({length:11},(_,i)=>'a'+i+'@example.com').join(',')}])assert.throws(()=>forwardingPayload({...base,...change},'me@example.com'))
})
test('reads server settings and hashes changes for concurrency checks',()=>{
  const empty=forwardingSettings({pref:[]}),active=forwardingSettings({pref:[{name:'zimbraPrefMailForwardingAddress',_content:'one@example.com'}]})
  assert.equal(empty.enabled,false);assert.equal(active.enabled,true);assert.equal(active.keepCopy,true);assert.notEqual(empty.version,active.version)
})
