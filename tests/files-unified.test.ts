import test from 'node:test'
import assert from 'node:assert/strict'
import {visibleLibraryItems} from '../shared/files-unified.ts'
test('all files includes real-provider folders and personal files; company is only a filter',()=>{
  const items=[
    {name:'Contrato.docx',owner:'tiago',origin:'local',kind:'file',source:'upload',favorite:false,shared:false,modified:'2026-10-23'},
    {name:'Financeiro',owner:'company',origin:'smb',kind:'folder',source:'smb',favorite:true,shared:true,modified:'2026-10-22'},
    {name:'Removido.docx',owner:'tiago',origin:'local',kind:'file',source:'upload',favorite:false,shared:false,modified:'2026-10-21',deletedAt:'2026-10-21'}
  ]
  assert.deepEqual(visibleLibraryItems(items,'all','tiago').map(item=>item.name),['Financeiro','Contrato.docx'])
  assert.deepEqual(visibleLibraryItems(items,'company','tiago').map(item=>item.name),['Financeiro'])
  assert.deepEqual(visibleLibraryItems(items,'personal','tiago').map(item=>item.name),['Contrato.docx'])
  assert.deepEqual(visibleLibraryItems(items,'favorites','tiago').map(item=>item.name),['Financeiro'])
  assert.deepEqual(visibleLibraryItems(items,'trash','tiago').map(item=>item.name),['Removido.docx'])
  assert.equal(visibleLibraryItems(items,'favorites','tiago','',true).length,2)
})
