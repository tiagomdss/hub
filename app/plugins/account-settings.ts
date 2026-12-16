import {defaultAccountSettings,validateAccountSettings,type AccountSettings} from '~~/shared/account-settings'
import {mailPreferenceDefaults,validateMailPreferences,type MailPreferences} from '~~/shared/mail-preferences'
import {createPreferenceSync,type PreferenceState} from '~~/shared/preference-sync'
import {createHubSessionMonitor} from '~/utils/hub-session-monitor'

export default defineNuxtPlugin(nuxtApp=>{
  const hubSession=createHubSessionMonitor(()=>$fetch<{email:string}>('/api/mail/session',{retry:0,timeout:8000,cache:'no-store'}))
  function store<T>(namespace:'hub'|'mail',defaults:()=>T,validate:(value:unknown)=>T){
    const state=reactive({value:defaults(),account:'',version:null,ready:false,saving:false,notice:'Conecte sua conta para sincronizar as configurações.'}) as PreferenceState<T>
    const key=(owner:string)=>(namespace==='hub'?'hub-account-settings:':'ntl-mail-preferences:')+owner
    function put(key:string,value:T){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
    const sync=createPreferenceSync<T>({state,defaults,validate,
      cached:owner=>{const value=localStorage.getItem(key(owner));return value?validate(JSON.parse(value)):null},
      cache:(owner,value)=>{
        try{
          const previous=localStorage.getItem(key(owner))
          if(previous&&previous!==JSON.stringify(value)&&!localStorage.getItem(key(owner)+':previous'))localStorage.setItem(key(owner)+':previous',previous)
        }catch{}
        put(key(owner),value)
      },backup:(owner,value)=>put(key(owner)+':unsynced',value),
      clearBackup:owner=>{try{localStorage.removeItem(key(owner)+':unsynced')}catch{}},
      read:async()=>{
        const data=await $fetch<{settings?:T;preferences?:T;version:number}>('/api/preferences/'+namespace,{retry:0,timeout:15000,cache:'no-store'})
        return {value:(namespace==='hub'?data.settings:data.preferences) as T,version:data.version}
      },
      write:(owner,value,version)=>$fetch<{version:number}>('/api/preferences/'+namespace,{method:'POST',retry:0,timeout:15000,body:{account:owner,version,[namespace==='hub'?'settings':'preferences']:value}})
    })
    return {state,sync}
  }
  const hub=store<AccountSettings>('hub',defaultAccountSettings,validateAccountSettings)
  const mail=store<MailPreferences>('mail',()=>({...mailPreferenceDefaults}),validateMailPreferences)
  const hubRefs=toRefs(hub.state),mailRefs=toRefs(mail.state)
  function refresh(){
    if(document.visibilityState!=='visible'||hubSession.expired.value)return
    // Reuse the existing 60 s / resume checks even when mailbox polling is off.
    void hubSession.check()
    void hub.sync.refresh()
    void mail.sync.refresh()
  }
  if(import.meta.client){
    let timer:ReturnType<typeof setInterval>|undefined
    nuxtApp.hook('app:mounted',()=>{
      window.addEventListener('focus',refresh);window.addEventListener('online',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',refresh)
      timer=setInterval(refresh,60000)
    })
    const cleanup=()=>{
      window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',refresh)
      if(timer)clearInterval(timer)
    }
    nuxtApp.vueApp.onUnmount(cleanup)
    if(import.meta.hot)import.meta.hot.dispose(cleanup)
  }
  return {provide:{
    hubSession,
    accountSettings:{settings:hubRefs.value,account:hubRefs.account,ready:hubRefs.ready,saving:hubRefs.saving,notice:hubRefs.notice,
      update:(patch:Partial<AccountSettings>)=>hub.sync.update({...hub.state.value,...patch}),restore:hub.sync.restore,refresh:hub.sync.refresh,
      reset:()=>{hub.sync.reset();mail.sync.reset()}},
    mailSettings:{preferences:mailRefs.value,syncNotice:mailRefs.notice,restore:mail.sync.restore,
      update:(key:keyof MailPreferences,value:boolean)=>mail.sync.update({...mail.state.value,[key]:value})}
  }}
})
