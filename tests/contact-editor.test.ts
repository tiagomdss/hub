import {test} from 'node:test'
import assert from 'node:assert/strict'
import {contactIsReadOnly,contactEditorDirty} from '../shared/contact-editor.ts'
const personal={name:'Pessoa',email:'person@example.com',phone:'123',company:'Empresa'}

test('directory group and directory contacts are always read-only',()=>{
  assert.equal(contactIsReadOnly(personal,'id'),true)
  assert.equal(contactIsReadOnly({...personal,email:'person@neeo.com.br',readOnly:true},'email'),true)
  assert.equal(contactIsReadOnly({...personal,email:'person@ntl.com.br'},'email'),true)
  assert.equal(contactIsReadOnly(personal,'email'),false)
})
test('read-only contact selection never produces an unsaved edit warning',()=>{
  assert.equal(contactEditorDirty(personal,{...personal,name:'Different'},true,true),false)
  assert.equal(contactEditorDirty(personal,personal,false,true),false)
})
test('personal contact warnings require real field changes',()=>{
  assert.equal(contactEditorDirty(personal,{...personal},true,false),false)
  assert.equal(contactEditorDirty(personal,{...personal,phone:'456'},true,false),true)
  const empty={name:'',email:'',phone:'',company:''}
  assert.equal(contactEditorDirty(null,empty,true,false),false)
  assert.equal(contactEditorDirty(null,{...empty,name:'Novo'},true,false),true)
})
