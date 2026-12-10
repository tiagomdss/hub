import {session,soap} from '../../utils/carbonio'
import {vacationKeys,vacationSettings} from '../../utils/mail-preference-tools'
export default defineEventHandler(async event=>{
  const user=session(event)
  return vacationSettings(await soap(event,'GetPrefsRequest',{pref:vacationKeys.map(name=>({name}))},user.token))
})
