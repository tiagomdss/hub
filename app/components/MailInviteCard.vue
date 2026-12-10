<script setup lang="ts">
type Invite={id:string;title:string;start:number|null;end:number|null;allDay:boolean;version:string;organizer:string;participants:{email:string;name:string;status:string}[];canReply:boolean;replyRequested:boolean}
const props=defineProps<{messageId:string}>(),emit=defineEmits<{busy:[active:boolean]}>()
const invite=ref<Invite|null>(null),error=ref(''),notice=ref(''),loading=ref(false)
let sequence=0,controller:AbortController|undefined
async function load(){const current=++sequence;controller?.abort();controller=new AbortController();invite.value=null;error.value='';loading.value=true;try{const data=await $fetch<{invite:Invite|null}>('/api/mail/invite',{query:{id:props.messageId},signal:controller.signal,retry:0,timeout:30000});if(current===sequence)invite.value=data.invite}catch(e:any){if(current===sequence&&!controller.signal.aborted)error.value='Não foi possível consultar a confirmação deste convite.'}finally{if(current===sequence)loading.value=false}}
watch(()=>props.messageId,()=>{notice.value='';void load()},{immediate:true})
onBeforeUnmount(()=>{sequence++;controller?.abort();emit('busy',false)})
function date(value:number){return new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',...(!invite.value?.allDay?{timeStyle:'short' as const}:{})}).format(value)}
async function changed(){notice.value='Resposta registrada pelo servidor. O status pode levar alguns instantes para chegar ao organizador.';await load()}
</script>
<template>
  <section v-if="invite||error||loading" class="mail-invite-card mb-[18px] min-w-0 shrink-0 rounded-[10px] border border-(--line) border-l-4 border-l-(--blue) bg-[linear-gradient(135deg,var(--soft),var(--surface))] px-4 py-3.5 text-xs leading-relaxed text-(--muted) [overflow-wrap:anywhere] [&_.participation]:mb-0!" aria-label="Convite de calendário">
    <p v-if="loading" role="status" class="flex items-center gap-2"><UIcon name="i-lucide-loader-circle" class="size-4 motion-safe:animate-spin" aria-hidden="true" />Consultando convite...</p>
    <template v-if="invite">
      <span class="text-[9px] font-bold tracking-[1.5px] text-(--blue)">CONVITE DE CALENDÁRIO</span>
      <h3 class="my-2 text-base text-(--ink)">{{invite.title}}</h3>
      <p v-if="invite.start!==null">{{date(invite.start)}}<template v-if="invite.end!==null"> — {{date(invite.allDay?invite.end-86400000:invite.end)}}</template> · {{invite.allDay?'Dia inteiro':'Horário de Brasília'}}</p>
      <CalendarParticipation :key="invite.id+invite.version" v-bind="invite" compact @refresh="load" @busy="emit('busy',$event)" @changed="changed" />
    </template>
    <p v-if="notice" role="status">{{notice}}</p>
    <div v-if="error" role="alert" class="flex flex-wrap items-center gap-2 text-error">{{error}} <UButton type="button" color="neutral" variant="outline" @click="load">Tentar novamente</UButton></div>
  </section>
</template>
