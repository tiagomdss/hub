import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mailFolderGroups} from '../shared/mail-folder-tree.ts'
import {folders} from '../server/utils/mail-model.ts'

test('explicit server parent wins over SOAP nesting, including flat responses',()=>{
  const result=folders({folder:[{id:'3',name:'Trash',folder:[{id:'257',l:'256',name:'Filha'}]},{id:'256',l:'1',name:'Projetos'},{id:'258',l:'257',name:'Neta'}]})
  assert.deepEqual(result.find(f=>f.id==='257')?.ancestors,['256'])
  assert.deepEqual(result.find(f=>f.id==='258')?.ancestors,['256','257'])
  assert.equal(result.some(f=>f.ancestors.includes('3')),false)
})
test('children stay with their actual parent and collapsing never moves them to another group',()=>{
  const rows=[{id:'2',name:'Inbox',ancestors:[]},{id:'3',name:'Trash',ancestors:[]},{id:'256',name:'Projetos',ancestors:[]},{id:'257',name:'Filha',ancestors:['256']},{id:'258',name:'Recebidos',ancestors:['2']}]
  const open=mailFolderGroups(rows,[],[],'',false)
  assert.deepEqual(open.find(g=>g.key==='personal')?.items.map(f=>f.id),['256','257'])
  assert.deepEqual(open.find(g=>g.key==='main')?.items.map(f=>f.id),['2','258'])
  assert.deepEqual(open.find(g=>g.key==='system')?.items.map(f=>f.id),['3'])
  const closed=mailFolderGroups(rows,['256','2'],[],'',false)
  assert.deepEqual(closed.find(g=>g.key==='personal')?.items.map(f=>f.id),['256'])
  assert.deepEqual(closed.find(g=>g.key==='main')?.items.map(f=>f.id),['2'])
  const search=mailFolderGroups(rows,['256'],[],'Filha',false)
  assert.deepEqual(search.find(g=>g.key==='personal')?.items.map(f=>f.id),['256','257'])
})
