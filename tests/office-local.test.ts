import test from 'node:test'
import assert from 'node:assert/strict'
import {localOfficeAddress,localOfficeDocument} from '../shared/office-local.ts'

test('Office accepts only local document leaf names',()=>{
  for(const name of ['documento.docx','planilha_1.xlsx','slides-2.pptx'])assert.equal(localOfficeDocument(name),true)
  for(const name of ['../documento.docx','a/b.docx','a\\b.docx','https://example.com/a.docx','a.exe',null])assert.equal(localOfficeDocument(name),false)
})

test('Office stays disabled for public deployments and non-loopback hosts',()=>{
  for(const host of ['127.0.0.1','localhost','[::1]'])assert.equal(localOfficeAddress(host,''),true)
  assert.equal(localOfficeAddress('beta.ntl.com.br',''),false)
  assert.equal(localOfficeAddress('127.0.0.1','https://beta.ntl.com.br'),false)
})
