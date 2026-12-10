<script setup lang="ts">
import {notificationText} from '~~/shared/notification-preview'
import {reminderDue,type ReminderEvent} from '~~/shared/calendar-reminders'
const props=defineProps<{account:string}>(),emit=defineEmits<{openCalendar:[]}>()
const {preferences}=useCalendarPreferences()
const events=ref<ReminderEvent[]>([]),alerts=ref<ReminderEvent[]>([]),error=ref('')
const accountSettings=useAccountSettings()
let state:Record<string,{until:number;expires:number}>={},refreshTimer:ReturnType<typeof setInterval>|undefined,tickTimer:ReturnType<typeof setInterval>|undefined,controller:AbortController|undefined,alive=true,running=false
function read(){state=Object.fromEntries(Object.entries(accountSettings.settings.value.reminders).filter(([,value])=>value.expires>Date.now()).slice(-1000))}
function write(){void accountSettings.update({reminders:{...state}})}
function mark(event:ReminderEvent,until=event.start+16*60000){state[event.key]={until,expires:event.start+86400000};write()}
function scan(){
  if(!preferences.value.enabled){alerts.value=[];return}
  read();const now=Date.now()
  for(const event of events.value){if(alerts.value.some(item=>item.key===event.key)||!reminderDue(event,now,preferences.value.fallbackMinutes)||(state[event.key]?.until||0)>now)continue;alerts.value.push(event);mark(event);if(preferences.value.desktop&&'Notification' in window&&Notification.permission==='granted'){try{new Notification('Calendário · '+notificationText(event.title,90),{body:[event.allDay?'Dia inteiro':clock(event.start),notificationText(event.location||'',100)].filter(Boolean).join(' · '),tag:'hub-calendar-'+event.key})}catch{}}}
}
async function refresh(){
  if(running||!preferences.value.enabled)return;running=true;controller=new AbortController()
  try{const now=Date.now();const data=await $fetch<{events:ReminderEvent[];truncated:boolean}>('/api/calendar/events',{query:{start:now-15*60000,end:now+31*86400000},signal:controller.signal,retry:0,timeout:90000});if(!alive)return;events.value=data.events;error.value=data.truncated?'Há muitos eventos; alguns lembretes podem não ter sido carregados.':'';scan()}
  catch(e:any){if(alive)error.value=(e?.statusCode||e?.response?.status)===401?'A sessão dos lembretes expirou. Reconecte sua conta para voltar a receber alertas.':e?.data?.statusMessage||'Não foi possível atualizar os lembretes. Eles podem estar desatualizados.'}
  finally{running=false}
}
function dismiss(event:ReminderEvent,snooze=false){read();mark(event,snooze?Date.now()+5*60000:undefined);alerts.value=alerts.value.filter(item=>item.key!==event.key)}
function clock(value:number){return new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'}).format(value)}
function resume(){if(!document.hidden){scan();void refresh()}}
watch(()=>preferences.value.enabled,enabled=>{if(enabled)void refresh();else alerts.value=[]})
onMounted(()=>{read();void refresh();refreshTimer=setInterval(()=>void refresh(),120000);tickTimer=setInterval(scan,15000);document.addEventListener('visibilitychange',resume)})
onBeforeUnmount(()=>{alive=false;controller?.abort();clearInterval(refreshTimer);clearInterval(tickTimer);document.removeEventListener('visibilitychange',resume)})
</script>
<template>
  <Teleport to="body">
    <div v-if="alerts.length" class="fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-4 z-[170] grid max-h-[calc(100dvh-32px)] w-[min(370px,calc(100vw-32px))] gap-3 overflow-y-auto overscroll-contain text-[var(--ink)]" aria-label="Lembretes de compromissos">
      <TransitionGroup enter-active-class="transition duration-200 motion-reduce:transition-none" leave-active-class="transition duration-200 motion-reduce:transition-none" enter-from-class="translate-y-4 opacity-0" leave-to-class="translate-y-4 opacity-0">
        <section v-for="event in alerts.slice(0,3)" :key="event.key" class="rounded-2xl border border-t-4 border-[var(--line)] border-t-[var(--blue)] bg-[var(--surface)] p-4 shadow-xl" role="status">
          <div class="flex items-center gap-2 text-[10px] tracking-wider text-[var(--muted)]">
            <UIcon name="i-lucide-bell" class="size-5 shrink-0 text-[var(--blue)]" />
            <span>LEMBRETE · {{ clock(event.start) }}</span>
            <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Fechar lembrete" class="ml-auto size-11 shrink-0" @click="dismiss(event)" />
          </div>
          <h2 class="my-2 break-words text-base font-semibold leading-relaxed">{{ event.title }}</h2>
          <p class="text-xs text-[var(--muted)]">{{ event.start>Date.now()?'Seu compromisso está chegando.':'Seu compromisso já começou.' }}</p>
          <footer class="mt-4 flex flex-wrap justify-end gap-2">
            <UButton type="button" color="neutral" variant="soft" size="sm" @click="dismiss(event,true)">Lembrar em 5 min</UButton>
            <UButton type="button" size="sm" @click="emit('openCalendar');dismiss(event)">Abrir calendário</UButton>
          </footer>
        </section>
      </TransitionGroup>
      <small v-if="alerts.length>3" class="rounded-lg bg-[var(--surface)] p-2 text-xs text-[var(--muted)]">Mais {{ alerts.length-3 }} lembrete(s) aguardando.</small>
    </div>
    <div v-if="error&&preferences.enabled" class="fixed bottom-2 left-4 z-[165] max-w-[calc(100vw-32px)] sm:left-[90px] sm:max-w-[calc(100vw-110px)]" role="status">
      <UAlert color="warning" variant="soft" :description="error" :ui="{ root: 'border border-[var(--line)] bg-[var(--surface)]', description: 'text-xs' }">
        <template #actions><UButton type="button" color="neutral" variant="soft" size="sm" @click="refresh">Tentar novamente</UButton></template>
      </UAlert>
    </div>
  </Teleport>
</template>
