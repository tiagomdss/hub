import {session,soap} from '../../utils/carbonio'
import {mailQuota} from '../../utils/mail-quota'
export default defineEventHandler(async event=>{
  const user=session(event)
  return mailQuota(await soap(event,'GetInfoRequest',{sections:'mbox,attrs'},user.token))
})
