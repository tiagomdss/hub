import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from '@vue/compiler-sfc'
import {effectiveFileRole,permissionAncestors,mayDelegate,roleLevel,type FileGrant} from '../shared/files-permissions.ts'
test('folder permissions are inherited on path boundaries and specific grants take precedence',()=>{
  const grants:FileGrant[]=[{path:'',principal:'a',role:'write'},{path:'Financeiro',principal:'a',role:'read'},{path:'Financeiro/Equipe',principal:'a',role:'manage'}]
  assert.equal(effectiveFileRole(grants,'a','Financeiro/arquivo.txt'),'read')
  assert.equal(effectiveFileRole(grants,'a','financeiro/equipe/file.txt'),'manage')
  assert.equal(effectiveFileRole(grants,'a','Financeiro2/file.txt'),'write')
  assert.equal(effectiveFileRole(grants,'b','Financeiro'),undefined)
  assert.deepEqual(permissionAncestors('a/b'),['','a','a/b'])
})
test('only manage access can delegate and an unknown role grants no access',()=>{
  for(const role of ['read','write',undefined] as const){assert.equal(mayDelegate(role,'read'),false);assert.equal(mayDelegate(role,'manage'),false)}
  assert.equal(mayDelegate('manage','manage'),true)
  assert.equal(roleLevel(undefined),0)
})
test('a specific file grant overrides inherited folder access without granting siblings',()=>{
  const grants:FileGrant[]=[{path:'Equipe',principal:'a',role:'read'},{path:'Equipe/arquivo.txt',principal:'a',role:'write'}]
  assert.equal(effectiveFileRole(grants,'a','Equipe/arquivo.txt'),'write')
  assert.equal(effectiveFileRole(grants,'a','Equipe/outro.txt'),'read')
  const service=readFileSync(new URL('../server/utils/files-permission-management.ts',import.meta.url),'utf8')
  assert.ok(service.includes('!item.isDirectory()&&!item.isFile()'))
})
test('details have one accessible close icon and permissions use directory avatars',()=>{
  const details=readFileSync(new URL('../app/components/HubFiles.vue',import.meta.url),'utf8')
  assert.ok(details.includes('class="file-detail-close" aria-label="Fechar detalhes"'))
  assert.ok(details.includes('@click="permissionPath=selected.path"'))
  assert.equal(details.includes('> Fechar detalhes</button>'),false)
  assert.ok(details.includes('<label class="editor-content-label">Conteúdo'))
  assert.ok(details.includes('<template v-if="formMode===\'file\'||formMode===\'edit\'">'))
  assert.equal(details.includes('@close="permissionPath=null;load()"'),false)
  const component=readFileSync(new URL('../app/components/FilesPermissions.vue',import.meta.url),'utf8')
  assert.ok(component.includes(':directory-id="actorUser.id"'))
  assert.ok(component.includes(':directory-id="user.id"'))
  assert.ok(component.includes('prefers-reduced-motion:reduce'))
  assert.ok(component.includes('html[data-mail-animations="false"]'))
})
test('local SMB remains fail closed for all accounts except the local share owner',()=>{
  const source=readFileSync(new URL('../server/utils/files-storage.ts',import.meta.url),'utf8')
  assert.ok(source.includes("user.email.toLowerCase()!==filesTestAccount"))
  assert.ok(source.includes("await requireFileRole(event,path,'read')"))
  const writes=readFileSync(new URL('../server/utils/files-mutations.ts',import.meta.url),'utf8')
  assert.ok(writes.includes("await requireFileRole(event,path,'write')"))
  const actions=readFileSync(new URL('../server/api/files/actions.post.ts',import.meta.url),'utf8')
  assert.ok(actions.includes("await requireFileRole(event,destination,'write')"))
  assert.ok(actions.includes('const actual=await filesWriter.preservedPath(body.id)'))
  assert.ok(actions.includes('if(actual!==path)'))
})
test('permission writes require confirmation and preserve an atomic before and after audit',()=>{
  const source=readFileSync(new URL('../server/api/files/permissions.post.ts',import.meta.url),'utf8')
  for(const fragment of ['boundedFilesBody(event,4096)','body.confirmed!==true','requireFileRole(event,path,\'manage\')','grantsVersion(connection)!==body.version','connection.beginTransaction()','hub_file_grant_audit','previous_role,next_role','connection.commit()','connection.rollback()'])assert.ok(source.includes(fragment),fragment)
  const component=readFileSync(new URL('../app/components/FilesPermissions.vue',import.meta.url),'utf8')
  const {descriptor,errors}=parse(component)
  assert.deepEqual(errors,[])
  assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:'FilesPermissions.vue',id:'file-permissions-test'}).errors,[])
})
