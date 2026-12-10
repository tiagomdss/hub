import type {AccountSettings} from '~~/shared/account-settings'
export function useHubAccessibility(){
  const {settings,update:save}=useAccountSettings(),preferences=computed(()=>settings.value.accessibility)
  function apply(){
    const root=document.documentElement
    let recovery=new URLSearchParams(window.location.search).get('recuperar-interface')==='1'
    try{
      if(recovery)sessionStorage.setItem('hub-interface-recovery','1')
      recovery=recovery||sessionStorage.getItem('hub-interface-recovery')==='1'
    }catch{}
    root.dataset.interfaceRecovery=String(recovery)
    root.dataset.hubColors=preferences.value.colors
    for(const key of ['contrast','largeText','reducedMotion','underlineLinks'] as const)root.dataset[key]=String(key==='reducedMotion'&&recovery?false:preferences.value[key])
  }
  onMounted(apply);watch(preferences,()=>{if(import.meta.client)apply()},{deep:true})
  function update(patch:Partial<AccountSettings['accessibility']>){void save({accessibility:{...preferences.value,...patch}})}
  return {preferences,update}
}
