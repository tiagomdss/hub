import test from 'node:test'
import assert from 'node:assert/strict'
import {editableFolder,validateFolderOperation} from '../server/utils/mail-folders.ts'
const base={action:'create',parent:'1',name:'Projetos',confirmed:true,requestId:'12345678-1234-1234-1234-123456789012'}
test('folder operations permit safe creation and non-system renaming only',()=>{
  assert.equal(validateFolderOperation(base).name,'Projetos')
  assert.equal(validateFolderOperation({...base,action:'rename',id:'256',previousName:'Antigo'}).id,'256')
  for(const action of ['delete','empty','trash','move'])assert.throws(()=>validateFolderOperation({...base,action}))
  assert.throws(()=>validateFolderOperation({...base,action:'rename',id:'2',previousName:'Inbox'}))
  assert.equal(editableFolder('6'),false)
})
test('folder names cannot change paths or inject selectors',()=>{
  for(const name of ['','  ','../Outra','a/b','a:b','a"b','a\nb','a'.repeat(101)])assert.throws(()=>validateFolderOperation({...base,name}))
  assert.throws(()=>validateFolderOperation({...base,parent:'3'}))
  assert.throws(()=>validateFolderOperation({...base,confirmed:false}))
  assert.equal(validateFolderOperation({...base,name:'  Financeiro  '}).name,'Financeiro')
})

test('custom folder lifecycle requires confirmation and protects system folders',()=>{
  for(const action of ['trash','restore','delete']){
    assert.equal(validateFolderOperation({...base,action,id:'8822',name:undefined}).action,action)
    for(const id of ['1','2','3','4','5','6','14'])assert.throws(()=>validateFolderOperation({...base,action,id}))
    assert.throws(()=>validateFolderOperation({...base,action,id:'8822',confirmed:false}))
  }
})

test('restore accepts only valid explicit destinations',()=>{assert.equal(validateFolderOperation({...base,action:'restore',id:'8822',parent:'256'}).parent,'256');for(const parent of ['3','4','6',undefined,'invalid'])assert.throws(()=>validateFolderOperation({...base,action:'restore',id:'8822',parent}))})
