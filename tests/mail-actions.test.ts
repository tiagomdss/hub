import test from 'node:test'
import assert from 'node:assert/strict'
import { validateMailAction } from '../server/utils/mail-actions.ts'
const base={confirmed:true,requestId:'12345678-1234-1234-1234-123456789012',ids:['12','13'],action:'read'}
test('maps only explicit reversible mail operations',()=>{
  assert.equal(validateMailAction({...base,action:'unread'}).operation,'!read')
  assert.equal(validateMailAction({...base,action:'unflag'}).operation,'!flag')
  assert.equal(validateMailAction({...base,action:'trash',folder:'999'}).destination,'3')
  assert.equal(validateMailAction({...base,action:'notSpam'}).destination,'2')
  assert.throws(()=>validateMailAction({...base,action:'delete'}))
  assert.throws(()=>validateMailAction({...base,action:'toString'}))
  assert.throws(()=>validateMailAction({...base,confirmed:false}))
})
test('validates bounded IDs and destination, prevents SOAP selector injection',()=>{
  assert.throws(()=>validateMailAction({...base,ids:['12,13']}))
  assert.throws(()=>validateMailAction({...base,ids:[]}))
  assert.throws(()=>validateMailAction({...base,ids:Array(31).fill('12')}))
  assert.throws(()=>validateMailAction({...base,action:'move'}))
  assert.throws(()=>validateMailAction({...base,action:'move',folder:'1'}))
  assert.deepEqual(validateMailAction({...base,ids:['12','12']}).ids,['12'])
})
