<script setup lang="ts">
const emit=defineEmits<{close:[];calendarImported:[]}>()
const accountSettings=useAccountSettings()
const motionAllowed=useHubMotion()
const scrollPanel=ref<HTMLElement|null>(null)
const section=ref<'mail'|'calendar'|'appearance'|'account'>('mail'),busy=ref(false),notice=ref(''),panel=ref<HTMLElement|null>(null)
const {preferences,update}=useCalendarPreferences()
const labels={mail:'Correio',calendar:'Calendário',appearance:'Aparência',account:'Minha conta'}
const icons={mail:'i-lucide-mail',calendar:'i-lucide-calendar-days',appearance:'i-lucide-palette',account:'i-lucide-user-round'}
watch(section,()=>{if(scrollPanel.value)scrollPanel.value.scrollTop=0},{flush:'post'})
let origin:HTMLElement|null=null
function close(){if(!busy.value)emit('close')}
async function desktop(){if(!('Notification' in window)){notice.value='Este navegador não oferece notificações.';return}const permission=await Notification.requestPermission();update({desktop:permission==='granted'});notice.value=permission==='granted'?'Notificações de calendário ativadas.':'Permissão não concedida; lembretes dentro do Hub continuam disponíveis.'}
onMounted(()=>{origin=document.activeElement as HTMLElement;panel.value?.querySelector('button')?.focus()})
onBeforeUnmount(()=>{if(origin?.isConnected)origin.focus()})
</script>
<template>
  <UModal :open="true" title="Configurações do Hub" :dismissible="!busy" :ui="{content:'max-w-[1120px]! p-0! ring-0! bg-transparent!'}" @update:open="value=>{if(!value)close()}"><template #content>
    <section ref="panel" class="mx-auto! flex h-[90dvh] w-[calc(100vw-24px)]! max-w-[1120px]! flex-col overflow-hidden rounded-2xl border border-(--line) bg-(--surface) text-(--ink) shadow-2xl min-[701px]:h-[min(800px,88dvh)]" aria-labelledby="hub-settings-title">
      <header class="relative! flex! min-h-0! shrink-0 items-center justify-between! gap-5 border-0! border-b! border-solid! border-(--line)! bg-transparent! p-5! min-[701px]:px-7! min-[701px]:py-6!">
        <div class="min-w-0"><small class="text-[8px] tracking-[1.7px] text-(--muted)">SUAS PREFERÊNCIAS, EM UM LUGAR</small><h2 id="hub-settings-title" class="m-0 mt-2 text-xl min-[701px]:text-2xl">Configurações do Hub</h2></div>
        <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-x" class="min-h-11 min-w-11 shrink-0 justify-center" :disabled="busy" @click="close" aria-label="Fechar configurações do Hub" />
      </header>
      <div class="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] min-[701px]:grid-cols-[185px_minmax(0,1fr)] min-[701px]:grid-rows-1">
        <nav class="grid grid-cols-2 gap-1.5 border-b border-(--line) bg-(--bg) p-2 min-[701px]:flex min-[701px]:flex-col min-[701px]:border-r min-[701px]:border-b-0 min-[701px]:px-3 min-[701px]:py-5" aria-label="Aplicativos e configurações">
          <UButton v-for="(label,id) in labels" :key="id" type="button" color="neutral" variant="ghost" :icon="icons[id]" class="min-h-11 min-w-0 justify-start text-left whitespace-normal p-2 text-sm" :class="[section===id ? 'bg-(--soft)! font-semibold text-(--blue)!' : 'text-(--ink)!', motionAllowed ? 'settings-nav-motion' : 'transition-none!']" :aria-pressed="section===id" aria-controls="hub-settings-content" :aria-disabled="busy" @click="!busy && (section=id)">{{label}}</UButton>
        </nav>
        <div ref="scrollPanel" id="hub-settings-content" class="min-h-0 min-w-0 overflow-y-auto overflow-x-hidden hub-scrollbar overscroll-contain [scrollbar-gutter:stable] p-4 min-[701px]:px-7 min-[701px]:py-6" role="region" :aria-label="labels[section]">
          <div :key="section" class="mx-auto w-full max-w-[800px]" :class="motionAllowed && section!=='mail'?'animate-settings-arrive':''">
          <h3 class="m-0 mb-[25px] text-xl">{{labels[section]}}</h3>
          <p v-if="accountSettings.saving.value||accountSettings.notice.value" class="mb-5 text-sm leading-relaxed text-(--muted)" role="status">{{accountSettings.saving.value?'Salvando suas preferências…':accountSettings.notice.value}}</p>
          <MailSignatureSettings v-if="section==='mail'" embedded @busy="busy=$event" @close="close" />
          <template v-else-if="section==='calendar'">
            <CalendarImportSettings @busy="busy=$event" @imported="emit('calendarImported')" />
            <p class="text-xs leading-[1.8] text-(--muted)">Alertas disponíveis em qualquer aplicativo enquanto o Hub estiver aberto e conectado.</p>
            <div class="flex items-center justify-between gap-5 border-b border-(--line) py-5">
              <span class="grid gap-2"><strong id="calendar-reminders-label" class="text-[13px]">Lembretes de compromissos</strong><small id="calendar-reminders-description" class="text-[11px] text-(--muted)">Mostrar pop-up no Correio, no Calendário e nos próximos aplicativos.</small></span>
              <USwitch :model-value="preferences.enabled" aria-labelledby="calendar-reminders-label" aria-describedby="calendar-reminders-description" class="shrink-0" @update:model-value="update({enabled:$event})" />
            </div>
            <UFormField label="Antecedência para eventos sem alarme" class="my-6">
              <USelect :model-value="preferences.fallbackMinutes" :items="[5,10,15,30,60].map(minutes=>({label:minutes+' minutos antes',value:minutes}))" :ui="{content:'z-[200]'}" class="w-full max-w-[260px]" @update:model-value="update({fallbackMinutes:Number($event)})" />
            </UFormField>
            <p class="text-xs leading-[1.8] text-(--muted)">O horário de alarme informado pelo servidor tem prioridade. Se o evento tem alarme mas o servidor não informa o próximo disparo, o Hub não inventa outro horário. Eventos de dia inteiro sem alarme não recebem o aviso padrão.</p>
            <div class="my-6 rounded-xl border border-(--line) bg-(--bg) p-[18px]">
              <h4 class="m-0 mb-2.5 text-[13px]">Notificações do sistema</h4>
              <p class="text-xs leading-[1.8] text-(--muted)">Podem avisar fora da aba, se o navegador permitir. Título, horário e local aparecem na notificação, inclusive na tela bloqueada se o sistema permitir.</p>
              <UButton v-if="!preferences.desktop" type="button" variant="outline" class="min-h-11 whitespace-normal" @click="desktop">Ativar notificações de calendário</UButton>
              <UButton v-else type="button" color="neutral" variant="outline" class="min-h-11 whitespace-normal" @click="update({desktop:false})">Desativar notificações de calendário</UButton>
              <p v-if="notice" class="text-xs leading-[1.8] text-(--muted)" role="status">{{notice}}</p>
            </div>
            <p class="text-xs leading-[1.8] text-(--muted)">Sem o Hub aberto, ou com o computador suspenso, esta etapa não garante alertas. Uma aba em segundo plano também pode sofrer atrasos do navegador. As preferências acima são salvas no banco por conta e não alteram alarmes no servidor de correio. A permissão de notificações precisa ser concedida em cada navegador.</p>
          </template>
          <HubAppearance v-else-if="section==='appearance'" />
          <template v-else>
            <p class="text-xs leading-[1.8] text-(--muted)">Nome e foto são consultados na conta autenticada. Quando a foto não estiver disponível, mostramos as iniciais, sem usar uma foto fictícia.</p>
            <div class="my-6 rounded-xl border border-(--line) bg-(--bg) p-[18px]"><h4 class="m-0 mb-2.5 text-[13px]">Identidade corporativa</h4><p class="text-xs leading-[1.8] text-(--muted)">Os dados corporativos são mantidos no ID NTL. Para atualizar seu nome ou sua foto, utilize o sistema de identidade.</p></div>
          </template>
          </div>
        </div>
      </div>
    </section>
  </template></UModal>
</template>
