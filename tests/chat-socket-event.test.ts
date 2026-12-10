import {test} from 'node:test'
import assert from 'node:assert/strict'
import {IncomingMessage} from 'node:http'
import {Socket} from 'node:net'
import {getCookie} from 'h3'
import {chatSocketEvent} from '../server/utils/chat-socket-event.ts'

test('socket upgrades preserve session cookies and initialize Nitro runtime config context',()=>{
  const socket=new Socket(),req=new IncomingMessage(socket)
  req.headers.cookie='ntl_mail_session=synthetic-session'
  const event=chatSocketEvent(req)
  assert.equal(getCookie(event,'ntl_mail_session'),'synthetic-session')
  assert.deepEqual(event.context.nitro.errors,[])
  // Nitro reads this property before creating an event-scoped runtime configuration.
  assert.equal(event.context.nitro.runtimeConfig,undefined)
  socket.destroy()
})
