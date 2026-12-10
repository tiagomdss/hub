import test from 'node:test'
import assert from 'node:assert/strict'
import {mailNotification,notificationText} from '../shared/notification-preview.ts'
test('notification previews are short plain text with mail context',()=>{
  assert.equal(notificationText('<b>Olá</b>\n mundo &amp; equipe'),'Olá mundo & equipe')
  assert.equal(notificationText('abcdefghij',5),'abcd…')
  const preview=mailNotification([{sender:'Marina',subject:'Reunião',snippet:'Vamos conversar?'},{sender:'Outro',subject:'Outro',snippet:''}])
  assert.equal(preview.title,'Correio · Marina')
  assert.equal(preview.body,'Reunião\nVamos conversar?\nMais 1 mensagem(ns).')
  assert.equal(mailNotification([]).title,'Hub NTL')
})
