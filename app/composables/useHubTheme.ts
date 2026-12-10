type Theme='system'|'light'|'dark'
export function useHubTheme(){
  const {settings,update}=useAccountSettings(),theme=computed(()=>settings.value.theme)
  const names={system:'Padrão do navegador',light:'Modo claro',dark:'Modo escuro'}
  function apply(){document.documentElement.dataset.hubTheme=theme.value}
  onMounted(apply);watch(theme,()=>{if(import.meta.client)apply()})
  function setTheme(value:Theme){void update({theme:value})}
  function cycleTheme(){setTheme(theme.value==='system'?'light':theme.value==='light'?'dark':'system')}
  const themeLabel=computed(()=>names[theme.value]+'. Alterar tema.')
  return {theme,themeLabel,cycleTheme,setTheme}
}
