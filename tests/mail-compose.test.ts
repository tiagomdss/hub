import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recipients,validateCompose,uploadId,validateFiles } from '../server/utils/mail-compose.ts'
import { replyAddresses,prefixedSubject } from '../app/utils/compose.ts'
const base={to:'ana@example.com',cc:'',bcc:'',subject:'Teste',text:'Texto',requestId:'12345678-1234-1234-1234-123456789012'}
test('attachments reject malformed objects, paths, controls and noncanonical base64',()=>{
  for(const file of [null,{}, {name:'../x',base64:'YQ=='},{name:'x\0.txt',base64:'YQ=='},{name:'x',base64:'YR=='},{name:' ',base64:''}])assert.throws(()=>validateFiles([file]))
  assert.deepEqual(validateFiles([{name:'arquivo.txt',base64:'YQ=='}]),[{name:'arquivo.txt',data:Buffer.from('a')}])
  assert.equal(validateFiles([{name:'vazio.txt',base64:''}])[0]?.data.length,0)
})
test('attachments enforce both count and aggregate size before upload',()=>{
  assert.throws(()=>validateFiles(Array.from({length:11},()=>({name:'x',base64:''}))))
  const base64=Buffer.alloc(5_000_001).toString('base64')
  assert.throws(()=>validateFiles([{name:'a',base64},{name:'b',base64}]),/10 MB/)
})
test('validates and deduplicates recipient lists without header injection',()=>{
  assert.deepEqual(recipients('ANA@example.com; ana@example.com'),['ana@example.com'])
  assert.throws(()=>recipients('a@example.com\r\nBcc: evil@example.com'))
  assert.throws(()=>recipients('invalid'))
  assert.throws(()=>validateCompose({...base,subject:'x\nBcc: a@example.com'}))
})
test('sending requires recipients; empty drafts are allowed',()=>{
  assert.throws(()=>validateCompose({...base,to:''}))
  assert.deepEqual(validateCompose({...base,to:''},true).to,[])
  assert.deepEqual(validateCompose({...base,cc:'ana@example.com, b@example.com'}).cc,['b@example.com'])
})
test('long subjects are preserved while header controls remain blocked',()=>{
  const subject='Assunto longo '.repeat(100)
  assert.equal(validateCompose({...base,subject}).subject,subject)
  assert.throws(()=>validateCompose({...base,subject:'x\0y'}))
})
test('reply-all honors reply-to and excludes own account and duplicate CC',()=>{
  const result=replyAddresses([{name:'Ana',address:'ana@example.com'}],[{name:'Me',address:'me@example.com'}],[{name:'A',address:'reply@example.com'},{name:'B',address:'b@example.com'}],[{name:'Reply',address:'reply@example.com'}],'me@example.com',true)
  assert.deepEqual(result,{to:'reply@example.com',cc:'b@example.com'})
  assert.equal(prefixedSubject('Re: Projeto'),'Re: Projeto')
  assert.equal(prefixedSubject('Projeto',true),'Enc: Projeto')
})
test('upload responses parsed as data, never evaluated as JavaScript',()=>{
  assert.equal(uploadId(`200,'null',[{"aid":"abc-123","filename":"a.txt"}]`),'abc-123')
  assert.equal(uploadId(`200,'null','abc-123'`),'abc-123')
  assert.throws(()=>uploadId(`200,'null',alert(1)`))
  assert.throws(()=>uploadId(`500,'null','abc'`))
})
