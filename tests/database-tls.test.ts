import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('storage database TLS verifies both trust chain and server identity',()=>{
  const database=readFileSync(new URL('../server/utils/hub-database.ts',import.meta.url),'utf8')
  assert.match(database,/readFileSync\(config\.caFile,'utf8'\)/)
  assert.match(database,/rejectUnauthorized:true/)
  assert.match(database,/verifyIdentity:true/)
  assert.doesNotMatch(database,/rejectUnauthorized:false|verifyIdentity:false/)
})
