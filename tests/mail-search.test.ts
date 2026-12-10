import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mailSearch } from '../server/utils/mail-search.ts'
test('empty search preserves the selected folder', () => { assert.equal(mailSearch('2'), 'inid:"2"') })
test('search includes sender, subject and body with a fixed folder scope', () => {
  assert.equal(mailSearch('2', 'projeto'), 'inid:"2" AND (from:"projeto" OR to:"projeto" OR subject:"projeto" OR content:"projeto")')
})
test('supports sender field and rejects unsupported fields and oversized input', () => {
  assert.equal(mailSearch('5','ana@example.com','from'), 'inid:"5" AND (from:"ana@example.com")')
  assert.throws(() => mailSearch('2','hello','delete'))
  assert.throws(() => mailSearch('2','a'.repeat(201)))
  assert.throws(() => mailSearch('2 OR in:anywhere','hello'))
})
test('quotes and backslashes cannot escape the literal search term', () => {
  assert.equal(mailSearch('2','x" OR in:anywhere \\'), 'inid:"2" AND (from:"x OR in:anywhere" OR to:"x OR in:anywhere" OR subject:"x OR in:anywhere" OR content:"x OR in:anywhere")')
})
test('combines sender, recipient and flags with AND', () => {
  assert.equal(mailSearch('2','', 'all', { from:'ana@example.com', to:'tiago@example.com', subject:'Projeto', unread:'1', attachment:'1' }), 'inid:"2" AND from:"ana@example.com" AND to:"tiago@example.com" AND subject:"Projeto" AND is:unread AND has:attachment')
})
test('converts valid calendar dates and rejects impossible ranges', () => {
  assert.equal(mailSearch('5','','all',{after:'2026-10-01',before:'2026-11-01'}),'inid:"5" AND after:10/01/2026 AND before:11/01/2026')
  assert.throws(()=>mailSearch('2','','all',{after:'2026-02-30'}))
  assert.throws(()=>mailSearch('2','','all',{after:'2026-11-01',before:'2026-10-01'}))
  assert.throws(()=>mailSearch('2','','all',{attachment:'yes'}))
})
