import assert from 'node:assert/strict'
import {createFilesReader} from '../server/utils/files-reader.ts'
const reader=createFilesReader('\\\\172.20.10.51\\beta-arquivos-teste')
const result=await reader.list('')
assert.ok(result.entries.some(file=>file.name==='LEIA-ME.txt'))
const file=await reader.download('LEIA-ME.txt')
assert.ok(file.bytes.length>0)
console.log(JSON.stringify({passed:true,files:result.entries.map(file=>({name:file.name,kind:file.kind,size:file.size})),sampleBytes:file.bytes.length,readOnly:true}))
