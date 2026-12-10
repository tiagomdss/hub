import { test } from 'node:test'
import assert from 'node:assert/strict'
import { folders, plainText, messageSummary } from '../server/utils/mail-model.ts'
test('excludes HTML, tracking and attachments', () => {
  assert.equal(plainText({ mp: [{ ct: 'text/html', content: '<img src="https://tracker.invalid">' }, { ct: 'text/plain', content: 'Seguro' }, { ct: 'text/plain', filename: 'secret.txt', content: 'Anexo' }] }), 'Seguro')
})

test('plain text accepts MIME charset and case without including attachments',()=>{
  assert.equal(plainText({mp:[{ct:'Text/Plain; charset=UTF-8',content:'Mensagem com acentos: ação'},{ct:'text/plain; charset=utf-8',cd:'attachment',content:'privado'}]}),'Mensagem com acentos: ação')
})
test('maps nested mail folders without calendar folders', () => {
  assert.deepEqual(folders({ folder: [{ id: '1', name: 'root', folder: [{ id: '2', name: 'Inbox', view: 'message', u: 3 }, { id: '10', name: 'Calendar', view: 'appointment' }] }] }), [{ id: '2', name: 'Caixa de entrada', unread: 3, ancestors: [] }])
})
test('hides system Chats and preserves nested mail folder hierarchy', () => {
  const result = folders({ folder: [{ id: '14', name: 'Chats', view: 'message' }, { id: '100', name: 'Clientes', view: 'message', folder: [{ id: '101', name: 'Projeto A', view: 'message' }] }] })
  assert.deepEqual(result.map(f => [f.id, f.ancestors]), [['100', []], ['101', ['100']]])
})
test('maps unread metadata and sender', () => {
  assert.equal(messageSummary({ id: 1, f: 'u', e: [{ t: 'f', a: 'test@example.com' }] }).unread, true)
})
