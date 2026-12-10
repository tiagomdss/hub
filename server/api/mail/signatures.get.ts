import { session, soap } from '../../utils/carbonio'
import { signatures, signatureDefaults, signaturePrefs } from '../../utils/mail-signatures'
export default defineEventHandler(async event=>{
  const user=session(event)
  const items=await soap(event,'GetSignaturesRequest',{},user.token)
  const prefs=await soap(event,'GetPrefsRequest',{pref:signaturePrefs.map(name=>({name}))},user.token)
  return { signatures:signatures(items), ...signatureDefaults(prefs) }
})
