import test from 'node:test'
import assert from 'node:assert/strict'
import {mailPageLabel} from '../shared/mail-page-label.ts'
import {folders} from '../server/utils/mail-model.ts'
const base={offset:0,length:30,more:true,grouped:false,filtered:false,folderTotal:10380}
test('folder count is direct, optional and does not use unread/IMAP/child counts',()=>{
  const f=folders({folder:[{id:'2',n:'10380',u:2,i4n:10900,folder:[{id:'42',n:0}]},{id:'44',n:'-2'},{id:'45',n:null},{id:'46',n:false}]})
  assert.deepEqual(f.map(x=>x.total),[10380,0,undefined,undefined,undefined])
})
test('page ranges are localized, respect actual page size and hide absent/inconsistent totals',()=>{
  assert.equal(mailPageLabel(base),'Mensagens 1–30 de 10.380')
  assert.equal(mailPageLabel({...base,offset:30}),'Mensagens 31–60 de 10.380')
  for(const total of [undefined,8,30,-1,NaN])assert.equal(mailPageLabel({...base,folderTotal:total}),'Mensagens 1–30')
})
test('filtered counts and grouped rows never use the unfiltered message count',()=>{
  assert.equal(mailPageLabel({...base,filtered:true}),'Mensagens 1–30')
  assert.equal(mailPageLabel({...base,grouped:true}),'Conversas 1–30')
  assert.equal(mailPageLabel({...base,offset:30,length:5,more:false,grouped:true}),'Conversas 31–35 de 35')
  assert.equal(mailPageLabel({...base,offset:0,length:0,more:false,filtered:true}),'0 mensagens')
  assert.equal(mailPageLabel({...base,offset:30,length:0,more:false}),'Nenhuma mensagem nesta página')
})
