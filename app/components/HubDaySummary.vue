<script setup lang="ts">
import {notificationText} from '~~/shared/notification-preview'
import {hubDayRange,type DaySummaryEvent as Event,type DaySummaryData} from '~~/shared/hub-day'
const props=defineProps<{initialData?:DaySummaryData|null}>()
const emit=defineEmits<{close:[];calendar:[]}>()
const events=ref<Event[]>([]),busy=ref(true),error=ref(''),truncated=ref(false),now=ref(Date.now()),panel=ref<HTMLElement|null>(null)
const range=hubDayRange(now.value)
const label=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',weekday:'long',day:'numeric',month:'long'}).format(now.value)
const upcoming=computed(()=>events.value.filter(event=>event.allDay||event.end>now.value))
const finished=computed(()=>events.value.filter(event=>!event.allDay&&event.end<=now.value))
const next=computed(()=>upcoming.value.find(event=>!event.allDay))
const controller=new AbortController()
let origin:HTMLElement|null=null,timer:ReturnType<typeof setInterval>|undefined
function time(value:number){return new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(value)}
async function refresh(){busy.value=true;error.value='';try{const data=await $fetch<{events:Event[];truncated:boolean}>('/api/calendar/events',{query:{start:range.start,end:range.end},signal:controller.signal,retry:0,timeout:90000});events.value=data.events.filter(event=>event.status!=='CANC'&&event.participation!=='DE');truncated.value=data.truncated}catch(e:any){if(!controller.signal.aborted)error.value=e?.data?.statusMessage||'Não foi possível consultar sua agenda. Você pode continuar no Hub e tentar novamente depois.'}finally{busy.value=false}}
function keys(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();emit('close')}if(event.key!=='Tab')return;const buttons=Array.from(panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled),summary')||[]).filter(el=>el.getClientRects().length);if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0]?.focus()}}
onMounted(()=>{origin=document.activeElement as HTMLElement;panel.value?.querySelector('button')?.focus();if(props.initialData){events.value=props.initialData.events.filter(event=>event.status!=='CANC'&&event.participation!=='DE');truncated.value=props.initialData.truncated;busy.value=false}else void refresh();timer=setInterval(()=>now.value=Date.now(),60000)})
onBeforeUnmount(()=>{controller.abort();clearInterval(timer);if(origin?.isConnected)origin.focus()})
</script>
<template>
  <div class="fixed inset-0 z-[180] grid place-items-center bg-slate-950/50 p-2.5 backdrop-blur-sm sm:p-6" @click.self="emit('close')" @keydown="keys">
    <section ref="panel" class="flex max-h-[90dvh] mx-auto! w-full! max-w-[680px]! flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="day-summary-title" tabindex="-1">
      <header class="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--line)] bg-gradient-to-br from-[var(--soft)] to-[var(--surface)] p-5 sm:p-7">
        <div class="min-w-0">
          <span class="text-[9px] font-bold tracking-[2px] text-[var(--blue)]">SEU DIA NO HUB</span>
          <h2 id="day-summary-title" class="my-2 text-2xl tracking-tight sm:text-3xl">Hoje, em um olhar.</h2>
          <p class="m-0 text-xs capitalize text-[var(--muted)]">{{ label }}</p>
        </div>
        <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Fechar resumo do dia" class="size-11 shrink-0" @click="emit('close')" />
      </header>
      <div class="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-7" :aria-busy="busy">
        <p v-if="busy" class="text-sm leading-7 text-[var(--muted)]" role="status">Consultando os compromissos da sua conta...</p>
        <div v-else-if="error" role="alert">
          <UAlert color="warning" variant="soft" :description="error" />
          <UButton type="button" variant="soft" class="mt-3" @click="refresh">Tentar novamente</UButton>
        </div>
        <template v-else>
          <div class="mb-5 grid grid-cols-2 gap-3">
            <div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3"><strong class="text-3xl text-[var(--blue)]">{{ events.length }}</strong><span class="text-xs text-[var(--muted)]">compromisso(s) hoje</span></div>
            <div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3"><strong class="text-3xl text-[var(--blue)]">{{ upcoming.length }}</strong><span class="text-xs text-[var(--muted)]">em andamento ou por vir</span></div>
          </div>
          <div v-if="next" class="mb-5 grid gap-2 rounded-xl border border-[var(--line)] bg-[var(--soft)] p-4">
            <small class="text-[9px] font-semibold tracking-wider text-[var(--blue)]">{{ next.start<=now?'ACONTECENDO AGORA':'PRÓXIMO COMPROMISSO' }}</small>
            <strong class="break-words text-base leading-relaxed">{{ next.title }}</strong>
            <span class="text-xs text-[var(--muted)]">{{ time(next.start) }} – {{ time(next.end) }}</span>
          </div>
          <UAlert v-if="truncated" color="warning" variant="soft" description="Há mais eventos do que esta consulta comporta. Confira o Calendário." class="mb-4" />
          <ol class="m-0 list-none p-0">
            <li v-for="event in upcoming" :key="event.key" class="grid grid-cols-[64px_minmax(0,1fr)] gap-3 border-b border-[var(--line)] py-4 sm:grid-cols-[72px_minmax(0,1fr)] sm:gap-4">
              <div class="flex flex-col gap-1 text-xs"><strong>{{ event.allDay?'Dia inteiro':time(event.start) }}</strong><small v-if="!event.allDay" class="text-[var(--muted)]">{{ time(event.end) }}</small></div>
              <div class="min-w-0">
                <h3 class="m-0 break-words text-sm font-semibold leading-relaxed">{{ event.title }}</h3>
                <p class="mb-0 mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-6 break-words text-[var(--muted)]">{{ notificationText(event.preview||'',240)||'Sem descrição informada neste compromisso.' }}</p>
                <p v-if="event.location" class="mb-0 mt-1 break-words text-xs text-[var(--muted)]">{{ event.location }}</p>
                <UBadge v-if="!event.allDay&&event.start<=now" variant="soft" class="mt-2">Em andamento</UBadge>
              </div>
            </li>
          </ol>
          <div v-if="!upcoming.length" class="p-6 text-center text-[var(--muted)]">
            <UIcon name="i-lucide-circle-check" class="mb-3 size-8 text-[var(--blue)]" />
            <h3 class="text-sm">{{ events.length?'Os compromissos de hoje já terminaram.':'Sua agenda está livre hoje.' }}</h3>
            <p class="text-xs">{{ events.length?'Você pode rever o que aconteceu abaixo.':'Nenhum compromisso encontrado nos calendários consultados.' }}</p>
          </div>
          <details v-if="finished.length" class="mt-5 text-xs text-[var(--muted)]">
            <summary class="cursor-pointer py-3 focus-visible:outline-2 focus-visible:outline-[var(--blue)]">Já terminaram · {{ finished.length }}</summary>
            <ol class="m-0 list-none p-0">
              <li v-for="event in finished" :key="event.key" class="grid grid-cols-[64px_minmax(0,1fr)] gap-3 border-b border-[var(--line)] py-4">
                <div class="flex flex-col gap-1"><strong>{{ time(event.start) }}</strong><small>{{ time(event.end) }}</small></div>
                <div class="min-w-0">
                  <h3 class="m-0 break-words text-sm font-semibold text-[var(--ink)]">{{ event.title }}</h3>
                  <p class="mb-0 mt-1 line-clamp-3 whitespace-pre-wrap break-words leading-6">{{ notificationText(event.preview||'',240)||'Sem descrição informada neste compromisso.' }}</p>
                  <p v-if="event.location" class="mb-0 mt-1 break-words">{{ event.location }}</p>
                </div>
              </li>
            </ol>
          </details>
        </template>
      </div>
      <footer class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--bg)] p-4 sm:px-7">
        <span class="text-[10px] text-[var(--muted)]">Agenda de hoje · horário de Brasília</span>
        <div class="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
          <UButton type="button" color="neutral" variant="ghost" size="sm" @click="emit('close')">Continuar no Hub</UButton>
          <UButton type="button" size="sm" trailing-icon="i-lucide-arrow-right" @click="emit('calendar')">Abrir Calendário</UButton>
        </div>
      </footer>
    </section>
  </div>
</template>
