import { getQuery, createError } from 'h3'
import { soap, session } from '../../utils/carbonio'
import { list, plainText, htmlText, inlineParts, messageSummary, messageDetails, visibleAttachments } from '../../utils/mail-model'
import {readableMailBody} from '../../utils/mail-original'
import {mailInviteReference} from '../../utils/mail-invite'
export default defineEventHandler(async event => {
  const user = session(event)
  const { id, remote } = getQuery(event)
  if (typeof id !== 'string' || !/^\d+$/.test(id)) throw createError({ statusCode: 400, statusMessage: 'Mensagem invalida' })
  const response = await soap(event, 'GetMsgRequest', { m: { id, read: 0, html: 1, neuter: 0, max: 200000 } }, user.token)
  const message = list<any>(response.m)[0]
  if (!message) throw createError({ statusCode: 404, statusMessage: 'Mensagem nao encontrada' })
  const formatted = await readableMailBody(event,message,id,user.token,remote === '1')
  const calendarInvite=!!mailInviteReference(message)
  return { calendarInvite, ...messageSummary(message), ...messageDetails(message), attachments: visibleAttachments(message), ...formatted, remoteAllowed: remote === '1' }
})
