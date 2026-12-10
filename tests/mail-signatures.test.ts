import { test } from 'node:test'
import assert from 'node:assert/strict'
import { signatures,signatureDefaults,validateSignature } from '../server/utils/mail-signatures.ts'
import { insertSignature } from '../app/utils/signature.ts'
test('uses plain version, safely converts HTML-only signatures',()=>{
  assert.equal(signatures({signature:{id:'a',content:[{type:'text/plain',_content:'Ana'},{type:'text/html',_content:'<b>Ana</b>'}]}})[0]?.text,'Ana')
  assert.doesNotMatch(signatures({signature:{id:'b',content:{type:'text/html',_content:'<script>bad()</script><p>Ola</p><img src=x>'}}})[0]!.text,/<|bad\(\)/)
})
test('maps separate defaults and validates writes',()=>{
  assert.deepEqual(signatureDefaults({pref:[{name:'zimbraPrefDefaultSignatureId',_content:'a'}]}),{newMessages:'a',replies:''})
  assert.deepEqual(signatureDefaults({_attrs:{zimbraPrefDefaultSignatureId:'a',zimbraPrefForwardReplySignatureId:'b'}}),{newMessages:'a',replies:'b'})
  assert.throws(()=>validateSignature({action:'content',confirmed:false}))
  assert.throws(()=>validateSignature({action:'content',confirmed:true,requestId:'a',name:'x',text:'x'.repeat(10001)}))
})
test('inserts above quotes, replaces without duplicating and protects edited content',()=>{
  const first=insertSignature('Ola\n\nOriginal','','Ana','\n\nOriginal')
  assert.equal(first.text,'Ola\n\n-- \nAna\n\n\nOriginal')
  const second=insertSignature(first.text,'Ana','Bia','\n\nOriginal')
  assert.equal(second.text.includes('Ana'),false)
  assert.equal(insertSignature(second.text.replace('Bia','Editada'),'Bia','Nova').changed,false)
})
