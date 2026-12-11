import test from 'node:test'
import assert from 'node:assert/strict'
import {signaturePrefs, signatures, validateSignature} from '../server/utils/mail-signatures.ts'
import {withSignatureWrite, writeSignature} from '../server/utils/mail-signature-mutations.ts'

type Row={id:string;name:string;content:{type:string;_content:string}[]}
const row=(id:string,name:string):Row=>({id,name,content:[{type:'text/plain',_content:name}]})
const main=row('main','Profissional'),short=row('short','Curta')
function service(rows=[main,short],newMessages='main',replies='short'){
  const db=new Map(rows.map(row=>[row.id,structuredClone(row)]))
  const prefs:Record<string,string>={[signaturePrefs[0]]:newMessages,[signaturePrefs[1]]:replies}
  const writes:{op:string,payload:any}[]=[]
  const options={rejectPrefs:false,rejectDelete:false,ignoreClear:false}
  const snapshot=()=>({newMessages:prefs[signaturePrefs[0]],replies:prefs[signaturePrefs[1]]})
  const call=async(op:string,payload:any)=>{
    if(op==='GetSignaturesRequest')return {signature:[...db.values()]}
    if(op==='GetPrefsRequest')return {_attrs:{...prefs}}
    writes.push({op,payload})
    if(op==='ModifyPrefsRequest'){
      if(options.rejectPrefs)throw new Error('simulated refusal')
      if(!options.ignoreClear)Object.assign(prefs,payload._attrs)
    }else if(op==='CreateSignatureRequest'){
      assert(!db.has(payload.signature.id));db.set(payload.signature.id,payload.signature)
      if(!prefs[signaturePrefs[0]])prefs[signaturePrefs[0]]=payload.signature.id
    }else if(op==='ModifySignatureRequest'){
      assert(db.has(payload.signature.id));db.set(payload.signature.id,payload.signature)
    }else if(op==='DeleteSignatureRequest'){
      if(options.rejectDelete)throw new Error('simulated uncertain write')
      assert(db.delete(payload.signature.id))
    }else assert.fail('Not an account signature operation: '+op)
    return {}
  }
  const remove=(id:string)=>({action:'delete',confirmed:true,id,previousVersion:signatures({signature:db.get(id)})[0]?.version,previousDefaults:snapshot()})
  const run=(command:any)=>writeSignature(validateSignature(command),call)
  return {db,run,remove,prefs,writes,snapshot,options}
}
test('creation keeps other signatures and opt-out; an identical retry does not duplicate it',async()=>{
  const s=service([main],'','main'), saved={action:'content',confirmed:true,requestId:'new',name:'Suporte',text:'Plantão'}
  const v=JSON.stringify(s.db.get('main'))
  await s.run(saved);await s.run(saved)
  assert.deepEqual(s.snapshot(),{newMessages:'',replies:'main'});assert.equal(s.db.size,2)
  assert.equal(JSON.stringify(s.db.get('main')),v)
  assert.deepEqual(s.writes.map(w=>w.op),['CreateSignatureRequest','ModifyPrefsRequest'])
  await assert.rejects(s.run({...saved,text:'Different'}),{statusCode:409})
  await assert.rejects(s.run({...saved,requestId:'third',name:'  PROFISSIONAL '}),{statusCode:422})
})
test('edit requires current version and never writes another signature or preferences',async()=>{
  const s=service(), version=s.remove('short').previousVersion
  const edit={action:'content',confirmed:true,id:'short',requestId:'edit',previousVersion:version,name:'Pessoal',text:'Atenciosamente'}
  await s.run(edit)
  await assert.rejects(s.run(edit),{statusCode:409})
  assert.deepEqual(s.writes.map(w=>w.op),['ModifySignatureRequest']);assert.equal(s.db.get('main')?.name,main.name)
})
test('deletion: handle all four default combinations, preserve unrelated IDs, verify absence, no message or draft APIs',async()=>{
  for(const n of ['main','short'])for(const r of ['main','short']){
    const s=service([main,short],n,r),command=s.remove('short')
    await s.run(command)
    assert.equal(s.db.has('short'),false);assert.equal(s.db.get('main')?.name,'Profissional')
    assert.deepEqual(s.snapshot(),{newMessages:n==='short'?'':n,replies:r==='short'?'':r})
    const cleared=Object.fromEntries([...(n==='short'?[[signaturePrefs[0],'']]:[]),...(r==='short'?[[signaturePrefs[1],'']]:[])])
    assert.deepEqual(s.writes,[...(Object.keys(cleared).length?[{op:'ModifyPrefsRequest',payload:{_attrs:cleared}}]:[]),{op:'DeleteSignatureRequest',payload:{signature:{id:'short'}}}])
    const count=s.writes.length
    await assert.rejects(s.run(command),{statusCode:404});assert.equal(s.writes.length,count)
  }
})
test('reject missing confirmation, unowned/edited signatures and changed default assignment before any write',async()=>{
  const s=service(),cmd=s.remove('short')
  assert.throws(()=>s.run({...cmd,confirmed:false}));assert.throws(()=>s.run({...cmd,previousVersion:''}));assert.throws(()=>s.run({...cmd,previousDefaults:undefined}))
  await assert.rejects(s.run({...cmd,id:'other'}),{statusCode:404})
  await assert.rejects(s.run({...cmd,previousVersion:'0'.repeat(64)}),{statusCode:409})
  s.prefs[signaturePrefs[0]]='short'
  await assert.rejects(s.run(cmd),{statusCode:409})
  assert.equal(s.writes.length,0)
})
test('refused/unverified changes to a default cannot delete its signature; partial outcome is explicit',async()=>{
  for(const mode of ['rejectPrefs','ignoreClear'] as const){
    const s=service();s.options[mode]=true
    await assert.rejects(s.run(s.remove('short')),/não foi excluída/)
    assert(s.db.has('short'));assert(!s.writes.some(x=>x.op==='DeleteSignatureRequest'))
  }
  const s=service();s.options.rejectDelete=true
  await assert.rejects(s.run(s.remove('short')),/uso automático já foi removido/)
  assert.equal(s.snapshot().replies,'')
})
test('changing defaults requires a current snapshot; exact replays do nothing',async()=>{
  const s=service(),command={action:'defaults',confirmed:true,previousDefaults:s.snapshot(),newMessages:'short',replies:'main'}
  await assert.rejects(s.run({...command,newMessages:'other'}),{statusCode:400})
  await assert.rejects(s.run({...command,previousDefaults:{newMessages:'',replies:''}}),{statusCode:409})
  await s.run(command);await s.run(command);assert.equal(s.writes.length,1)
})
test('same-account writes cannot race in a Hub instance; failed operations release lock',async()=>{
  let release!:()=>void
  const pending=withSignatureWrite('A@example.test',()=>new Promise<void>(res=>{release=res}))
  await assert.rejects(withSignatureWrite('a@example.test',async()=>{}),{statusCode:409})
  await withSignatureWrite('b@example.test',async()=>{})
  release();await pending
  await assert.rejects(withSignatureWrite('a@example.test',async()=>{throw new Error('timeout')}))
  await withSignatureWrite('a@example.test',async()=>{})
})
