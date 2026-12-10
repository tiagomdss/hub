import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,compileTemplate} from '@vue/compiler-sfc'
const source=readFileSync(new URL('../app/components/HubFiles.vue',import.meta.url),'utf8')
test('duplicate names use one top-layer alert rather than the background error and toast',()=>{
  assert.ok(source.includes('conflictDialog.value?.showModal()'))
  assert.ok(source.includes('role="alertdialog"'))
  assert.ok(source.includes("error.value='';formError.value='';showNameConflict();return false"))
  assert.ok(source.includes('else if(!nameConflict.value)formError.value=error.value'))
  assert.ok(source.includes('input?.focus();input?.select()'))
})
test('file refresh keeps existing rows while first load uses an accessible skeleton',()=>{
  assert.ok(source.includes('listingSkeleton.value=!listingReady.value||next!==path.value'))
  assert.ok(source.includes('v-if="loading&&listingSkeleton"'))
  assert.ok(source.includes('v-if="!error&&!(loading&&listingSkeleton)"'))
  assert.ok(source.includes(':inert="loading"'))
  assert.ok(source.includes('recordsBusy&&!recordsReady'))
  assert.ok(source.includes('if(cleanup.removed)'))
  assert.ok(source.includes('id!==recordsSequence'))
})
test('skeletons compile and do not require motion to finish loading',()=>{
  for(const name of ['HubFiles','FilesSkeleton']){
    const code=readFileSync(new URL(`../app/components/${name}.vue`,import.meta.url),'utf8')
    const {descriptor,errors}=parse(code)
    assert.deepEqual(errors,[])
    assert.deepEqual(compileTemplate({source:descriptor.template!.content,filename:name+'.vue',id:'files-loading-test'}).errors,[])
    if(name==='FilesSkeleton'){
      assert.ok(code.includes('role="status"'))
      assert.ok(code.includes('aria-hidden="true"'))
      assert.equal(code.includes('animation:'),false)
    }
  }
})
