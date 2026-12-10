import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
function files(path:string):string[]{return readdirSync(path,{withFileTypes:true}).flatMap(item=>item.isDirectory()?files(join(path,item.name)):[join(path,item.name)])}
test('application confirmations use Hub dialogs, never native browser prompts',()=>{
  for(const path of files(fileURLToPath(new URL('../app',import.meta.url))).filter(path=>/\.(vue|ts)$/.test(path))){
    assert.doesNotMatch(readFileSync(path,'utf8'),/\b(?:window|globalThis)\.(?:confirm|alert|prompt)\s*\(/,path)
  }
})
