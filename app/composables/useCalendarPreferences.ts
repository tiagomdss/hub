import type {AccountSettings} from '~~/shared/account-settings'
export function useCalendarPreferences(){
  const {settings,update:save}=useAccountSettings(),preferences=computed(()=>settings.value.calendar)
  function update(value:Partial<AccountSettings['calendar']>){void save({calendar:{...preferences.value,...value}})}
  return {preferences,update}
}
