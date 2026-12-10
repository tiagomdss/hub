import { readBody, createError, getHeader } from 'h3'
import { checkOrigin, rateLimit, soap, connect } from '../../utils/carbonio'
import {passwordLoginInput,passwordMailboxLogin} from '../../utils/password-login'
export default defineEventHandler(async event => {
  checkOrigin(event)
  if (Number(getHeader(event, 'content-length') || 0) > 8192) throw createError({ statusCode: 413 })
  const input=passwordLoginInput(await readBody(event))
  rateLimit('connection:' + input.email.toLowerCase())
  const account=await passwordMailboxLogin(input,(operation,payload,token)=>soap(event,operation,payload,token))
  connect(event,account.email,account.token,account.lifetime)
  return { email:account.email, readOnly: false, manualSend: true }
})
