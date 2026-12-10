<script setup lang="ts">
import {displayPersonName} from '~~/shared/person-name'
const props=defineProps<{id:string;version:string;organizer:string;participants:{email:string;name:string;status:string}[];canReply:boolean;replyRequested:boolean;compact?:boolean}>()
const emit=defineEmits<{refresh:[];changed:[];busy:[value:boolean]}>()
const labels:Record<string,string>={AC:'Confirmado',DE:'Recusou',TE:'Provisório',NE:'Aguardando resposta',DG:'Delegado'}
const choices=[{verb:'ACCEPT',label:'Aceitar'},{verb:'TENTATIVE',label:'Provisório'},{verb:'DECLINE',label:'Recusar'}] as const
const selected=ref<typeof choices[number]|null>(null),busy=ref(false),uncertain=ref(false),error=ref('')
const requestId=ref('')
onMounted(()=>requestId.value=crypto.randomUUID())
watch(selected,value=>emit('busy',!!value))
onBeforeUnmount(()=>emit('busy',false))
async function answer(confirmed:boolean){const choice=selected.value;selected.value=null;if(!confirmed||!choice||busy.value||uncertain.value)return;busy.value=true;emit('busy',true);error.value='';try{await $fetch('/api/calendar/reply',{method:'POST',retry:0,timeout:90000,body:{id:props.id,version:props.version,requestId:requestId.value,verb:choice.verb,confirmed:true}});emit('changed')}catch(e:any){const status=e?.statusCode||e?.response?.status;uncertain.value=!status||status>=500||status===409;error.value=e?.data?.statusMessage||'Resposta não confirmada; confira o convite antes de repetir.'}finally{busy.value=false;emit('busy',false)}}
</script>
<template>
  <section :class="compact ? 'mt-3' : 'my-5 rounded-xl border border-(--line) bg-(--bg) p-4.5'" class="text-[11px] leading-relaxed text-(--muted)" aria-label="Confirmação de participantes">
    <h3 v-if="!compact" class="mb-3 text-sm text-(--ink)">Participantes e confirmações</h3>
    <UButton type="button" color="neutral" variant="outline" size="sm" :disabled="busy||!!selected" @click="emit('refresh')">Atualizar respostas</UButton>
    <p v-if="organizer" class="my-2 [overflow-wrap:anywhere]">Organizador: {{organizer}}</p>
    <details :open="!compact" class="my-2.5">
      <summary class="cursor-pointer py-1.5">Participantes · {{participants.filter(p=>p.status==='AC').length}} confirmado(s) · {{participants.filter(p=>p.status==='NE').length}} aguardando</summary>
      <ul class="m-0 list-none p-0">
        <li v-for="person in participants" :key="person.email" class="flex items-start justify-between gap-3 border-b border-(--line) py-3 max-[500px]:flex-col">
          <span class="min-w-0 [overflow-wrap:anywhere]"><strong class="text-xs text-(--ink)">{{displayPersonName(person.name)}}</strong><small v-if="person.name!==person.email" class="mt-1 block text-[10px]">{{person.email}}</small></span>
          <UBadge color="neutral" variant="outline" class="shrink-0 text-[10px]" :class="person.status==='AC' ? 'text-(--event-meeting)' : person.status==='DE' ? 'font-bold' : ''">{{labels[person.status]||'Status indisponível'}}</UBadge>
        </li>
      </ul>
    </details>
    <p v-if="!participants.length">Sem participantes convidados.</p>
    <p v-else-if="!compact">Os status refletem as respostas informadas pelo servidor, não apenas a entrega do e-mail.</p>
    <div v-if="canReply" class="mt-4 flex flex-wrap gap-2"><UButton v-for="choice in choices" :key="choice.verb" type="button" color="neutral" variant="outline" size="sm" :disabled="busy||uncertain" @click="selected=choice">{{choice.label}}</UButton></div>
    <p v-if="canReply&&!replyRequested" class="my-2">O convite não solicitou confirmação; o servidor pode registrar a resposta apenas na sua agenda.</p>
    <p v-if="busy" role="status">Enviando resposta...</p><p v-if="error" role="alert">{{error}}</p>
    <Teleport to="body"><MailActionConfirm v-if="selected" class="z-[220]" :title="selected.label+' convite?'" :description="'Sua participação será atualizada. O servidor enviará a resposta ao organizador quando o convite solicitar confirmação.'" confirm-label="Confirmar resposta" :trash="selected.verb==='DECLINE'" @answer="answer" /></Teleport>
  </section>
</template>
