import {session,soap} from '../../utils/carbonio'
import {hubProfile,directoryProfile} from '../../utils/hub-profile'
import {directoryConfigured,directoryAccountAllowed,directoryContacts} from '../../utils/udm-directory'
export default defineEventHandler(async event=>{
  const user=session(event)
  setResponseHeader(event,'Cache-Control','private, no-store')
  const account=await soap(event,'GetInfoRequest',{sections:'attrs'},user.token).catch(()=>({}))
  const profile=hubProfile(account,user.email)
  if(!directoryConfigured(event)||!directoryAccountAllowed(event,user.email))return profile
  try{
    return directoryProfile(profile,user.email,await directoryContacts(event),true)
  }catch{
    // Directory enrichment must not prevent access to an authenticated mailbox.
    return profile
  }
})
