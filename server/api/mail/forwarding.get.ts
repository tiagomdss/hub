import {session,soap} from '../../utils/carbonio'
import {forwardingKeys,forwardingSettings} from '../../utils/mail-forwarding'
export default defineEventHandler(async event=>{
  const user=session(event)
  return forwardingSettings(await soap(event,'GetPrefsRequest',{pref:forwardingKeys.map(name=>({name}))},user.token))
})
