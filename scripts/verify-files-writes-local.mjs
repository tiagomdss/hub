import assert from 'node:assert/strict'
import {createFilesWriter} from '../server/utils/files-writer.ts'
const writer=createFilesWriter('\\\\172.20.10.51\\beta-arquivos-teste')
const folder='Validacao-Beta-'+new Date().toISOString().replace(/\D/g,'')
await writer.create(folder,undefined)
const path=folder+'/validacao.txt'
await writer.create(path,Buffer.from('Versao inicial de validacao.'))
const first=await writer.text(path)
await writer.edit(path,'Segunda versao de validacao.',first.version,'validation:local')
const versions=await writer.records('version',path)
assert.equal(versions.length,1)
const removed=await writer.trash(path,'validation:local')
await writer.restore(removed.trashId)
assert.equal((await writer.text(path)).content,'Segunda versao de validacao.')
await writer.restoreVersion(versions[0].id,(await writer.text(path)).version,'validation:local')
assert.equal((await writer.text(path)).content,'Versao inicial de validacao.')
const cleanup=await writer.trash(folder,'validation:local')
console.log(JSON.stringify({passed:true,createdFolder:folder,create:true,upload:true,edit:true,versionRestore:true,trashRestore:true,cleanup:'Pasta de validacao movida para lixeira recuperavel',trashId:cleanup.trashId}))
