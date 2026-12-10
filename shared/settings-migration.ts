import {defaultAccountSettings,validateAccountSettings,type AccountSettings} from './account-settings.ts'
export function migrateLocalSettings(storage:Record<string,string|null>,account:string){
  let result=defaultAccountSettings()
  const parse=(key:string)=>{try{return JSON.parse(storage[key]||'null')}catch{return null}}
  const accept=(patch:Partial<AccountSettings>)=>{try{result=validateAccountSettings({...result,...patch})}catch{/* Preserve the source; one invalid legacy section cannot erase another. */}}
  const theme=storage['ntl-hub-theme'];if(theme)accept({theme:theme as AccountSettings['theme']})
  const accessibility=parse('ntl-hub-accessibility');if(accessibility)accept({accessibility:{...result.accessibility,...accessibility}})
  const calendar=parse('hub-calendar-preferences');if(calendar)accept({calendar:{...result.calendar,...calendar}})
  const templates=parse('ntl-mail-templates:'+account);if(templates)accept({templates})
  const reminders=parse('hub-reminders:'+account);if(reminders&&typeof reminders==='object')accept({reminders:Object.fromEntries(Object.entries(reminders).filter(([,v]:any)=>v&&v.expires>Date.now()).slice(-1000)) as AccountSettings['reminders']})
  return result
}
