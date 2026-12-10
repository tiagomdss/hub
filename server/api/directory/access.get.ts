import {session} from '../../utils/carbonio'
import {directoryAccountAllowed,directoryConfigured} from '../../utils/udm-directory'
export default defineEventHandler(event=>{
  const user=session(event)
  setHeader(event,'Cache-Control','private, no-store')
  return {allowed:directoryConfigured(event)&&directoryAccountAllowed(event,user.email)}
})
