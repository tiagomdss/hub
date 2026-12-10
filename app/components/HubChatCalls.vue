<script setup lang="ts">
import type {ChatCallNotice} from '~~/shared/chat-calls'
const realtime=useChatRealtime(),{active,respond}=useChatCalls(),{confirm}=useHubDialog()
const incoming=computed(()=>realtime.calls.value.find(c=>!c.outgoing&&!c.accepted)),working=ref(false),dialog=ref<HTMLElement>()
const {muted,blocked,enable}=useCallRingtone(computed(()=>incoming.value?.id))
const seen=new Set<string>()
let restored=false
let expiry:ReturnType<typeof setTimeout>|undefined
watch(()=>[active.value?.id,realtime.calls.value] as const,([,calls])=>{
  if(!restored&&realtime.synced.value){restored=true;const existing=calls.find(c=>c.accepted);if(!active.value&&existing)active.value={...existing,title:existing.outgoing?existing.title:existing.name}}
  if(active.value){if(calls.some(c=>c.id===active.value?.id))seen.add(active.value.id);else if(seen.has(active.value.id))active.value=null}
  clearTimeout(expiry)
  const soonest=Math.min(...calls.map(c=>c.expires))
  if(Number.isFinite(soonest))expiry=setTimeout(()=>realtime.refresh(),Math.max(100,soonest-Date.now()+200))
},{deep:true})
watch(incoming,async value=>{if(value){await nextTick();dialog.value?.querySelector<HTMLButtonElement>('[data-accept]')?.focus()}})
watch(realtime.status,value=>{if(value==='expired'||value==='offline')active.value=null})
async function answer(call:ChatCallNotice,action:'accept'|'decline'|'end'){
  if(working.value)return;working.value=true
  try{await respond(call,action)}catch(error:any){await confirm(error?.data?.statusMessage||'Não foi possível confirmar sua resposta.',{title:'Chamada não confirmada',confirmLabel:'Entendi'})}finally{working.value=false}
}
function trap(event:KeyboardEvent){if(event.key!=='Tab')return;const buttons=Array.from(dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')||[]);if(!buttons.length)return;const index=buttons.indexOf(document.activeElement as HTMLButtonElement);event.preventDefault();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus()}
onBeforeUnmount(()=>{clearTimeout(expiry);active.value=null})
</script>
<template>
  <Teleport to="body">
    <Transition name="incoming-call">
      <div v-if="incoming" class="incoming-backdrop">
        <section ref="dialog" class="incoming-dialog" role="dialog" aria-modal="true" aria-labelledby="incoming-call-title" @keydown="trap">
          <span class="incoming-label">HUB NTL · CHAMADA RECEBIDA</span>
          <span class="incoming-avatar"><HubAvatar :name="incoming.name" :directory-id="incoming.caller"/></span>
          <h2 id="incoming-call-title">{{incoming.name}}</h2>
          <p>{{incoming.video?'Está chamando você para uma chamada de vídeo e áudio.':'Está chamando você para uma chamada de áudio.'}}</p>
          <small>A câmera e o microfone só serão usados após sua confirmação na tela da chamada.</small>
          <button v-if="blocked&&!muted" class="ringtone-control" @click="enable">Ativar som da chamada</button>
          <button v-else class="ringtone-control" :aria-pressed="muted" @click="muted=!muted">{{muted?'Ativar toque':'Silenciar toque'}}</button>
          <div class="incoming-actions"><button class="decline" :disabled="working" @click="answer(incoming,'decline')">Recusar</button><button data-accept class="accept" :disabled="working||!!active" @click="answer(incoming,'accept')">{{working?'Aguarde…':'Aceitar '+(incoming.video?'vídeo':'áudio')}}</button></div>
        </section>
      </div>
    </Transition>
  </Teleport>
  <LazyHubChatCall v-if="active" :key="active.id" :call-id="active.id" :conversation="active.room" :title="active.title" :video="active.video" :outgoing="active.outgoing" :waiting="realtime.calls.value.find(c=>c.id===active?.id)?.status==='ringing'" @close="answer(active,'end')"/>
</template>
<style scoped>
.ringtone-control{display:block;margin:18px auto 0;background:none;border:0;color:var(--blue);font-size:12px;min-height:44px;padding:10px 16px}
.incoming-backdrop{position:fixed;inset:0;z-index:220;display:grid;place-items:center;padding:24px;background:#080e18a8;backdrop-filter:blur(8px)}.incoming-dialog{width:min(430px,100%);padding:36px;border:1px solid var(--line);border-radius:26px;background:radial-gradient(ellipse at top,var(--soft),transparent 75%),var(--surface);color:var(--ink);text-align:center;box-shadow:0 25px 90px #0005}.incoming-label{font-size:9px;letter-spacing:2px;color:var(--blue);font-weight:700}.incoming-avatar{display:block;width:88px;height:88px;border-radius:28px;background:var(--soft);color:var(--blue);margin:28px auto 22px;font-size:25px;box-shadow:0 0 0 9px var(--bg)}.incoming-dialog h2{font-size:25px;margin:0 0 14px}.incoming-dialog p{font-size:15px;line-height:1.7}.incoming-dialog small{display:block;color:var(--muted);font-size:12px;line-height:1.7}.incoming-actions{display:flex;gap:12px;margin-top:30px}.incoming-actions button{flex:1;min-height:48px;border-radius:13px;font-weight:600}.incoming-actions .decline{background:#b52d40;color:#fff;border-color:#b52d40}.incoming-actions .accept{background:var(--blue);color:var(--bg);border-color:var(--blue)}.incoming-call-enter-active,.incoming-call-leave-active{transition:opacity 180ms ease}.incoming-call-enter-active .incoming-dialog{animation:call-arrive 220ms ease-out}@keyframes call-arrive{from{transform:translateY(16px) scale(.96)}to{transform:none}}@media(prefers-reduced-motion:reduce){.incoming-call-enter-active,.incoming-call-leave-active{transition:none}.incoming-call-enter-active .incoming-dialog{animation:none}}
</style>
