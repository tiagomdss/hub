<script setup lang="ts">
import {displayPersonName} from '~~/shared/person-name'
import {teamsInvitation} from '~~/shared/teams-invitation'
type Details={meetingUrl?:string;description:string;url:string;organizer:string;participants:{email:string;name:string;status:string}[]}
const props=defineProps<{id:string}>()
const details=ref<Details|null>(null),busy=ref(false),error=ref('')
const labels:Record<string,string>={AC:'Confirmou',DE:'Recusou',TE:'Provisório',NE:'Aguardando',DG:'Delegado'}
let sequence=0,controller:AbortController|undefined
const link=computed(()=>{try{const url=new URL(details.value?.meetingUrl||details.value?.url||'');return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}})
const counts=computed(()=>({accepted:details.value?.participants.filter(p=>p.status==='AC').length||0,pending:details.value?.participants.filter(p=>p.status==='NE').length||0}))
async function refresh(){const current=++sequence;controller?.abort();controller=new AbortController();busy.value=true;error.value='';try{const result=await $fetch<Details>('/api/calendar/event',{query:{id:props.id},signal:controller.signal,retry:0,timeout:30000});if(current===sequence)details.value=result}catch(e:any){if(current===sequence&&!controller.signal.aborted)error.value='Não foi possível consultar os detalhes e as confirmações.'}finally{if(current===sequence)busy.value=false}}
watch(()=>props.id,()=>{details.value=null;void refresh()},{immediate:true})
onBeforeUnmount(()=>{sequence++;controller?.abort()})
</script>
<template>
  <section class="my-5 border-t border-(--line) pt-4 text-[11px] leading-relaxed text-(--muted)" aria-label="Prévia e confirmações">
    <p v-if="busy" role="status">Consultando detalhes...</p><p v-if="error" role="alert">{{error}}</p>
    <template v-if="details">
      <h3 class="mt-4 mb-2 text-xs text-(--ink)">Sobre o evento</h3>
      <TeamsInvitation :text="details.description||'Sem descrição informada.'" />
      <UButton v-if="link&&!teamsInvitation(details.description)" :to="link" target="_blank" rel="noopener noreferrer" color="neutral" variant="outline" size="sm" trailing-icon="i-lucide-arrow-up-right">Entrar na reunião</UButton>
      <h3 class="mt-4 mb-2 text-xs text-(--ink)">Participantes</h3>
      <p v-if="details.organizer" class="[overflow-wrap:anywhere]">Organizador: {{details.organizer}}</p>
      <p v-if="details.participants.length" class="rounded-lg bg-(--soft) p-2">{{counts.accepted}} confirmou(aram) · {{counts.pending}} aguardando</p>
      <ul class="m-0 list-none p-0"><li v-for="person in details.participants" :key="person.email" class="flex flex-col items-start gap-2 border-b border-(--line) py-3">
        <div class="min-w-0 [overflow-wrap:anywhere]"><strong class="font-semibold text-(--ink)">{{displayPersonName(person.name)}}</strong><small v-if="person.name!==person.email" class="mt-1 block text-[10px]">{{person.email}}</small></div>
        <UBadge color="neutral" variant="outline" class="text-[10px]" :class="person.status==='AC' ? 'text-(--event-meeting)' : ''">{{labels[person.status]||'Não informado'}}</UBadge>
      </li></ul>
      <p v-if="!details.participants.length">Sem participantes convidados.</p><small v-else class="text-[10px]">Respostas informadas pelo servidor.</small>
    </template>
    <UButton type="button" color="neutral" variant="outline" size="sm" class="mt-3.5" :disabled="busy" @click="refresh">{{busy?'Atualizando...':'Atualizar confirmações'}}</UButton>
  </section>
</template>
