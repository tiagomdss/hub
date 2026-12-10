import type {Ref} from 'vue'
export function useMailPolling(enabled:Ref<boolean>,paused:Ref<boolean>,refresh:()=>Promise<void>){
  let timer:ReturnType<typeof setTimeout>|undefined,mounted=false,running=false,failures=0
  function schedule(){clearTimeout(timer);if(mounted&&enabled.value&&!document.hidden)timer=setTimeout(tick,Math.min(120000,30000*2**failures))}
  async function tick(){
    if(!mounted||!enabled.value||document.hidden)return
    if(running||paused.value){schedule();return}
    running=true
    try{await refresh();failures=0}catch{failures=Math.min(2,failures+1)}finally{running=false;schedule()}
  }
  const visibility=()=>{clearTimeout(timer);if(!document.hidden){failures=0;void tick()}}
  watch(enabled,()=>{if(mounted)schedule()})
  onMounted(()=>{mounted=true;schedule();document.addEventListener('visibilitychange',visibility)})
  onBeforeUnmount(()=>{mounted=false;clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)})
}
