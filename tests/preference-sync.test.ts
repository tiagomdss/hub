import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPreferenceSync,type PreferenceState} from '../shared/preference-sync.ts'
type Value={reducedMotion:boolean}
const defaults=():Value=>({reducedMotion:false})
function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(done=>resolve=done);return {promise,resolve}}
function fixture(){
  const state:PreferenceState<Value>={value:defaults(),account:'',version:null,ready:false,saving:false,notice:''}
  let remote={value:defaults(),version:0},offline=false
  const cache=new Map<string,Value>(),backups=new Map<string,Value>(),writes:{owner:string;value:Value;version:number}[]=[]
  const io={read:async(_owner:string)=>{if(offline)throw new Error('offline');return structuredClone(remote)},write:async(owner:string,value:Value,version:number)=>{if(offline)throw new Error('offline');if(version!==remote.version)throw {statusCode:409};writes.push({owner,value,version});remote={value,version:version+1};return {version:remote.version}}}
  const sync=createPreferenceSync({state,defaults,validate:(v:unknown)=>{assert.equal(typeof (v as Value).reducedMotion,'boolean');return {...v as Value}},read:owner=>io.read(owner),write:(...args)=>io.write(...args),cached:owner=>cache.get(owner)||null,cache:(owner,v)=>{cache.set(owner,v)},backup:(owner,v)=>{backups.set(owner,v)},clearBackup:owner=>{backups.delete(owner)}})
  return {state,sync,io,cache,backups,writes,setRemote:(value:Value,version:number)=>{remote={value,version}},offline:(value:boolean)=>{offline=value}}
}
test('empty server state replaces stale cached motion without writing it back',async()=>{
  const f=fixture();f.cache.set('a@example.com',{reducedMotion:true})
  await f.sync.restore('A@example.com');assert.deepEqual(f.state.value,defaults());assert.equal(f.writes.length,0);assert.equal(f.state.version,0)
})
test('refresh observes server deletion even after loading a nonzero version',async()=>{
  const f=fixture();f.setRemote({reducedMotion:true},4);await f.sync.restore('a@example.com')
  f.setRemote(defaults(),0);await f.sync.refresh();assert.deepEqual(f.state.value,defaults());assert.equal(f.writes.length,0)
})
test('offline cache is account scoped and never automatically uploaded on reconnect',async()=>{
  const f=fixture();f.cache.set('a@example.com',{reducedMotion:true});f.offline(true)
  await f.sync.restore('a@example.com');assert.equal(f.state.value.reducedMotion,true)
  await f.sync.update({reducedMotion:true});assert.equal(f.backups.size,1)
  f.offline(false);await f.sync.refresh();assert.equal(f.state.value.reducedMotion,false);assert.equal(f.writes.length,0);assert.equal(f.backups.size,1)
  f.offline(true);await f.sync.restore('b@example.com');assert.deepEqual(f.state.value,defaults())
})
test('an older read cannot replace a user edit made while the read was pending',async()=>{
  const f=fixture();await f.sync.restore('a@example.com');const read=deferred<{value:Value;version:number}>();f.io.read=()=>read.promise
  const refreshing=f.sync.refresh();await Promise.resolve()
  const saving=f.sync.update({reducedMotion:true});read.resolve({value:defaults(),version:0})
  await refreshing;assert.equal(await saving,true);assert.equal(f.state.value.reducedMotion,true);assert.equal(f.writes.length,1)
})
test('queued edits use sequential versions and clear backup only after the newest save',async()=>{
  const f=fixture();await f.sync.restore('a@example.com')
  await Promise.all([f.sync.update({reducedMotion:true}),f.sync.update(defaults())])
  assert.deepEqual(f.writes.map(w=>w.version),[0,1]);assert.equal(f.state.version,2);assert.equal(f.backups.size,0)
})
test('an edit in the same tick as a refresh is not replaced by the queued read',async()=>{
  const f=fixture();await f.sync.restore('a@example.com')
  const reading=f.sync.refresh(),saving=f.sync.update({reducedMotion:true})
  await reading;await saving;assert.equal(f.state.value.reducedMotion,true);assert.equal(f.writes.length,1)
})
test('refresh waits for writes and deduplicates simultaneous focus requests',async()=>{
  const f=fixture();await f.sync.restore('a@example.com');const write=deferred<{version:number}>();f.io.write=()=>write.promise
  const saving=f.sync.update({reducedMotion:true});await Promise.resolve();f.setRemote({reducedMotion:true},1)
  const first=f.sync.refresh(),second=f.sync.refresh();assert.equal(first,second)
  write.resolve({version:1});await saving;await first;assert.equal(f.state.value.reducedMotion,true)
})
test('late account responses and queued writes cannot cross logout or account switch',async()=>{
  const f=fixture();const read=deferred<{value:Value;version:number}>();f.io.read=()=>read.promise
  const old=f.sync.restore('a@example.com');await Promise.resolve();f.sync.reset()
  f.io.read=async()=>({value:defaults(),version:0});await f.sync.restore('b@example.com')
  read.resolve({value:{reducedMotion:true},version:8});await old
  assert.equal(f.state.account,'b@example.com');assert.deepEqual(f.state.value,defaults());assert.equal(f.state.version,0)
})
test('conflicts preserve backup and next refresh adopts server without retrying stale edits',async()=>{
  const f=fixture();await f.sync.restore('a@example.com');f.setRemote(defaults(),5)
  assert.equal(await f.sync.update({reducedMotion:true}),false);assert.equal(f.backups.size,1)
  await f.sync.refresh();assert.equal(f.state.version,5);assert.deepEqual(f.state.value,defaults());assert.equal(f.writes.length,0)
})
