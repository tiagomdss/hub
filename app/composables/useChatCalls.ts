import type {ChatCallNotice} from '~~/shared/chat-calls'
export function useChatCalls(){
  const active=useState<(ChatCallNotice&{title:string})|null>('hub-active-call',()=>null)
  const starting=useState('hub-starting-call',()=>false)
  const realtime=useChatRealtime(),{confirm}=useHubDialog()
  async function start(room:string,title:string,video:boolean){
    if(active.value||starting.value)return
    starting.value=true
    try{
      const result=await $fetch<{call:ChatCallNotice}>('/api/chat/ring',{method:'POST',retry:0,timeout:15000,body:{action:'start',room,video}})
      active.value={...result.call,title};realtime.refresh()
    }catch(error:any){await confirm(error?.data?.statusMessage||'Não foi possível iniciar a chamada.',{title:'Chamada indisponível',confirmLabel:'Entendi'})}finally{starting.value=false}
  }
  async function respond(call:ChatCallNotice,action:'accept'|'decline'|'end'){
    const result=await $fetch<{call:ChatCallNotice|null}>('/api/chat/ring',{method:'POST',retry:0,timeout:15000,body:{action,id:call.id,room:call.room}})
    if(action==='accept'&&result.call)active.value={...result.call,title:call.outgoing?call.title:call.name}
    if(action==='end')active.value=null
    realtime.refresh()
  }
  return {active,start,respond}
}
