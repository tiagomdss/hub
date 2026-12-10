import {chatUuid} from '~~/shared/chat'
import type {ChatCallNotice} from '~~/shared/chat-calls'
export default defineNuxtPlugin(()=>{
  const modules=useHubModules()
  const status=ref<'offline'|'connecting'|'connected'|'reconnecting'|'expired'>('offline'),revision=ref(0),notice=ref(''),total=ref(0)
  const items=ref<{room:string;title:string;unread:number;updated:string}[]>([])
  const synced=ref(false)
  const calls=ref<ChatCallNotice[]>([])
  watch(status,value=>{if(value==='offline'||value==='expired')calls.value=[]})
  let account='',epoch=0,socket:WebSocket|undefined,retry:ReturnType<typeof setTimeout>|undefined,heartbeat:ReturnType<typeof setInterval>|undefined,debounce:ReturnType<typeof setTimeout>|undefined,attempt=0,loading=false,dirty=false,lastHeard=0,connecting=false
  function reset(){epoch++;account='';clearTimeout(retry);clearTimeout(debounce);clearInterval(heartbeat);if(socket){socket.onclose=null;socket.close();socket=undefined}status.value='offline';items.value=[];total.value=0;notice.value='';synced.value=false;loading=false;dirty=false;attempt=0;connecting=false}
  async function refresh(){
    if(!modules.chat||!account||import.meta.server)return
    if(loading){dirty=true;return}loading=true;const ticket=epoch
    try{
      const result=await $fetch<{total:number;items:typeof items.value;calls:ChatCallNotice[]}>('/api/chat/notifications',{retry:0,timeout:20000})
      if(ticket!==epoch)return
      items.value=result.items;total.value=result.total;notice.value='';synced.value=true
      calls.value=result.calls||[]
    }
    catch{if(ticket===epoch)notice.value='Não foi possível atualizar as notificações.'}
    finally{if(ticket===epoch){loading=false;if(dirty){dirty=false;void refresh()}}}
  }
  function invalidate(){clearTimeout(debounce);debounce=setTimeout(()=>{revision.value++;void refresh()},100)}
  function reconnect(ticket:number){if(ticket!==epoch||!account)return;status.value='reconnecting';clearTimeout(retry);retry=setTimeout(()=>void connect(ticket),Math.min(30000,1000*2**Math.min(attempt++,5))+Math.random()*500)}
  async function connect(ticket:number){
    if(!modules.chat||ticket!==epoch||!account||connecting||socket)return
    connecting=true
    status.value=attempt?'reconnecting':'connecting'
    try{
      const data=await $fetch<{url:string}>('/api/chat/realtime',{retry:0,timeout:20000})
      if(ticket!==epoch)return
      const current=new WebSocket(data.url);socket=current
      current.onopen=()=>{if(ticket!==epoch){current.close();return}status.value='connected';attempt=0;lastHeard=Date.now();clearInterval(heartbeat);heartbeat=setInterval(()=>{if(current.readyState!==WebSocket.OPEN)return;if(Date.now()-lastHeard>60000){current.close();return}current.send('{"type":"ping"}')},25000)}
      current.onmessage=event=>{if(ticket!==epoch||typeof event.data!=='string'||event.data.length>512)return;lastHeard=Date.now();try{const data=JSON.parse(event.data);if(data.type==='ready'||data.type==='changed'&&chatUuid(data.room))invalidate()}catch{current.close()}}
      current.onerror=()=>current.close()
      current.onclose=event=>{if(ticket!==epoch||socket!==current)return;clearInterval(heartbeat);socket=undefined;if(event.code===4001){status.value='expired';items.value=[];total.value=0;notice.value='Reconecte sua conta para receber notificações.';return}reconnect(ticket)}
    }catch(error){if(ticket!==epoch)return;if((error as any)?.statusCode===401||(error as any)?.statusCode===403){status.value='expired';items.value=[];total.value=0;notice.value='Reconecte sua conta para acessar o Chat.';return}reconnect(ticket)}finally{if(ticket===epoch)connecting=false}
  }
  function start(owner:string){if(!modules.chat||import.meta.server||account===owner)return;reset();account=owner;void connect(epoch);void refresh()}
  function sync(){if(!account)return;invalidate();if(!socket&&status.value!=='expired'){clearTimeout(retry);void connect(epoch)}}
  if(import.meta.client&&modules.chat){window.addEventListener('online',sync);window.addEventListener('focus',sync);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync()})}
  return {provide:{chatRealtime:{status,revision,notice,total,items,synced,calls,start,reset,refresh:sync}}}
})
