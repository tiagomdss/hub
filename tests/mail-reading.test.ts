import test from 'node:test'
import assert from 'node:assert/strict'
import {readingSections,readingTokens,readingField} from '../shared/mail-reading.ts'
test('structured reading labels only exact known single-line fields',()=>{
  assert.deepEqual(readingField('Início: 20/10/2026, 09:00'),{label:'Início',value:'20/10/2026, 09:00'})
  assert.equal(readingField('Texto: qualquer coisa'),null)
  assert.equal(readingField('Descrição: linha\noutra linha'),null)
})
test('reading separates only explicit signatures and preserves quoted history',()=>{
  assert.deepEqual(readingSections('Olá\r\n\r\nUma mensagem.\r\n-- \r\nMaria\r\n> Histórico'),{body:'Olá\n\nUma mensagem.',signature:'Maria',quote:'> Histórico'})
  assert.equal(readingSections('Atenciosamente,\nUma frase que continua').signature,'')
})
test('reading links preserve text and reject credentials without interpreting HTML',()=>{
  const text='Leia https://example.com/path. Fale com ana@example.com. <script>x</script>'
  const tokens=readingTokens(text)
  assert.equal(tokens.map(token=>token.text).join(''),text)
  assert.deepEqual(tokens.filter(token=>token.href).map(token=>token.href),['https://example.com/path','mailto:ana@example.com'])
  assert.equal(readingTokens('https://user:password@example.com').some(token=>token.href),false)
})
