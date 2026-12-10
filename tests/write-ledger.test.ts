import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {WriteLedger,SESSION_WRITE_LIMIT} from '../server/utils/write-ledger.ts'

test('autosaves beyond the pilot limit retain early sends and unknown results',()=>{
  const ledger=new WriteLedger()
  ledger.set('send:first',{state:'done',result:{id:'1',action:'send'}})
  ledger.set('send:uncertain',{state:'unknown'})
  ledger.set('send:pending',{state:'pending'})
  for(let i=0;i<1000;i++)ledger.set('draft:'+i,{state:'done',result:{id:'2',action:'draft'}})
  assert.equal(ledger.size,1003)
  assert.equal(ledger.get('send:first')?.result?.id,'1')
  assert.equal(ledger.get('send:uncertain')?.state,'unknown')
  assert.equal(ledger.get('send:pending')?.state,'pending')
})

test('memory limit blocks new IDs without dropping history or blocking completion',()=>{
  const ledger=new WriteLedger()
  for(let i=0;i<SESSION_WRITE_LIMIT;i++)ledger.set(String(i),{state:'pending'})
  assert.throws(()=>ledger.set('overflow',{state:'pending'}),{statusCode:429})
  ledger.set('0',{state:'unknown'})
  ledger.set('1',{state:'done',result:{id:'7',action:'send'}})
  assert.equal(ledger.size,SESSION_WRITE_LIMIT)
  assert.equal(ledger.get('0')?.state,'unknown')
  assert.equal(ledger.get('1')?.result?.id,'7')
  assert.equal(ledger.has('overflow'),false)
})

test('the same request cannot be reserved twice, including after completion or uncertainty',()=>{
  for(const state of ['pending','done','unknown'] as const){
    const ledger=new WriteLedger()
    ledger.set('send:one',{state})
    assert.throws(()=>ledger.set('send:one',{state:'pending'}),{statusCode:409})
    assert.equal(ledger.get('send:one')?.state,state)
  }
})

test('all write-history routes use the central safety limit, not the pilot cap',()=>{
  for(const group of ['mail','calendar']){
    const root=new URL('../server/api/'+group+'/',import.meta.url)
    for(const file of readdirSync(root).filter(name=>name.endsWith('.post.ts'))){
      const source=readFileSync(new URL(file,root),'utf8')
      if(!source.includes('user.writes'))continue
      assert.doesNotMatch(source,/writes\.size\s*>=\s*100\b/,file)
      assert.match(source,/writes\.size\s*>=\s*SESSION_WRITE_LIMIT/,file)
    }
  }
})
