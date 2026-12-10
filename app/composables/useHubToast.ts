import type {Ref} from 'vue'
export type HubToast = {id:string;message:string;kind:'success'|'error'|'info';duration:number}
export function useHubToast(){
  const items=useState<HubToast[]>('hub-toasts',()=>[])
  function dismiss(id:string){items.value=items.value.filter(item=>item.id!==id)}
  function show(message:string,kind:HubToast['kind']='info'){
    if(!message.trim())return
    items.value=[...items.value.slice(-3),{id:crypto.randomUUID(),message,kind,duration:kind==='error'?10000:6000}]
  }
  return {items,show,dismiss}
}
// Consume transient confirmations; persistent errors stay next to their controls.
export function useHubFeedback(source:Ref<string>){
  const toast=useHubToast()
  watch(source,message=>{if(message){toast.show(message);source.value=''}},{flush:'sync'})
}
