import {playCallChime} from '~~/shared/call-ringtone'
export function useCallRingtone(callId:Ref<string|undefined>){
  const muted=ref(false),blocked=ref(false)
  let context:AudioContext|undefined,timer:ReturnType<typeof setInterval>|undefined,stopChime:(()=>void)|undefined,disposed=false
  function stop(){clearInterval(timer);timer=undefined;stopChime?.();stopChime=undefined}
  function sound(){if(disposed||!callId.value||muted.value||context?.state!=='running')return;stopChime?.();stopChime=playCallChime(context)}
  function schedule(){stop();if(!callId.value||muted.value)return;if(context?.state!=='running'){blocked.value=true;return}blocked.value=false;sound();timer=setInterval(sound,3000)}
  async function enable(){
    if(disposed||!window.AudioContext)return
    try{context??=new AudioContext();if(context.state==='suspended')await context.resume();if(!disposed)schedule()}catch{blocked.value=!!callId.value}
  }
  function gesture(){if(!context||context.state==='suspended')void enable()}
  watch(callId,()=>{muted.value=false;blocked.value=false;schedule()})
  watch(muted,schedule)
  onMounted(()=>{document.addEventListener('pointerdown',gesture);document.addEventListener('keydown',gesture)})
  onBeforeUnmount(()=>{disposed=true;stop();document.removeEventListener('pointerdown',gesture);document.removeEventListener('keydown',gesture);void context?.close()})
  return {muted,blocked,enable}
}
