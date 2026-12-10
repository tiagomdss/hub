export function useMailPreferences(){
  const store=useNuxtApp().$mailSettings
  function apply(){
    const root=document.documentElement
    root.dataset.mailDensity=store.preferences.value.compact?'compact':'comfortable'
    root.dataset.mailSnippets=String(store.preferences.value.snippets)
    root.dataset.mailAnimations=String(store.preferences.value.animations)
  }
  onMounted(apply)
  watch(store.preferences,()=>{if(import.meta.client)apply()},{deep:true})
  return store
}
