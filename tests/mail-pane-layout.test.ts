import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fitMailPanes,mailPaneLimits,readMailPaneWidths} from '../shared/mail-pane-layout.ts'

test('pane resizing preserves usable folders, list and reading area',()=>{
  for(const width of [620,800,1100,1600])for(const folders of [-100,180,100000])for(const messages of [-500,370,100000]){
    const result=fitMailPanes(width,{folders,messages})
    assert.ok(result.folders>=160);assert.ok(result.messages>=200)
    assert.ok(width-result.folders-result.messages>=220)
  }
})
test('invalid or corrupted local cache does not break pane rendering',()=>{
  for(const raw of [null,'bad','[]','{}','{"folders":"200","messages":300}'])assert.equal(readMailPaneWidths(raw),null)
  assert.deepEqual(readMailPaneWidths('{"folders":250,"messages":400}'),{folders:250,messages:400})
  assert.deepEqual(fitMailPanes(1000,{folders:NaN,messages:Infinity}),{folders:254,messages:370})
})
test('reader boundary reflects folder width and rejects non-finite viewport sizes',()=>{
  assert.equal(mailPaneLimits(900,300,'messages').max,380)
  assert.deepEqual(fitMailPanes(NaN,{folders:254,messages:370}),{folders:160,messages:200})
})
