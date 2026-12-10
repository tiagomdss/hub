import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {parse,compileTemplate} from '@vue/compiler-sfc'

test('unified file navigation and four detail tabs compile with motion and accessibility guards',async()=>{
  for(const name of ['HubFiles','FilesLibrary','HubOfficeLocal']){
    const source=await readFile(new URL('../app/components/'+name+'.vue',import.meta.url),'utf8')
    const {descriptor,errors}=parse(source)
    assert.deepEqual(errors,[])
    assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:name+'.vue',id:'test-'+name}).errors,[])
    if(name==='FilesLibrary'){
      assert.match(source,/role="tablist"/);assert.match(source,/aria-controls/);assert.match(source,/ArrowRight/)
      assert.match(source,/prefers-reduced-motion/);assert.match(source,/data-reduced-motion/)
      for(const tab of ['sharing','conversation','activity','versions'])assert.ok(source.includes("id:'"+tab+"'"))
      assert.match(source,/integração dos anexos do chat ainda não foi ativada/)
    }
    if(name==='HubFiles'){assert.match(source,/files-library-nav/);assert.doesNotMatch(descriptor.template!.content,/files-space-switch/)}
    if(name==='HubOfficeLocal'){assert.doesNotMatch(source,/onlyoffice/i);assert.match(source,/engine:'collabora'/)}
  }
})
