<script setup lang="ts">
import {calendarKinds,calendarKindColors,type CalendarKind} from '~~/shared/calendar-kind'
import {eventOnDay} from '~~/shared/calendar-display'
type Calendar={id:string;name:string;color?:string}
const calendarColors=[{label:'Azul',value:'#3978ce'},{label:'Verde',value:'#238278'},{label:'Âmbar',value:'#b5732f'},{label:'Lilás',value:'#9366b3'},{label:'Rosa',value:'#b75372'}]
const editingCalendar=ref<Calendar|null>(null),calendarName=ref(''),calendarColor=ref<string>(),calendarSaving=ref(false),calendarError=ref('')
function openCalendarSettings(calendar:Calendar){
  editingCalendar.value=calendar;calendarName.value=calendar.name;calendarColor.value=undefined;calendarError.value=''
}
async function saveCalendarSettings(){
  const target=editingCalendar.value
  if(!target||calendarSaving.value)return
  calendarSaving.value=true;calendarError.value=''
  try{
    const updated=await $fetch<Calendar>('/api/calendar/settings',{method:'POST',retry:0,body:{id:target.id,name:calendarName.value,color:calendarColor.value}})
    calendars.value=calendars.value.map(calendar=>calendar.id===target.id?updated:calendar)
    editingCalendar.value=null
    await refresh()
  }catch(e:any){calendarError.value=e?.data?.statusMessage||'Não foi possível confirmar a alteração.'}
  finally{calendarSaving.value=false}
}
const emit=defineEmits<{lock:[active:boolean]}>()
const importRevision=useState('calendar-import-revision',()=>0)
watch(importRevision,()=>{void refresh()})
const motionAllowed=useHubMotion()
const showEditor=ref(false),editId=ref<string|undefined>(),saveNotice=ref('')
function createEvent(){editId.value=undefined;showEditor.value=true}
function editEvent(id:string){editId.value=id;showEditor.value=true}
watch(showEditor,active=>emit('lock',active))
onBeforeUnmount(()=>emit('lock',false))
type Event={kind?:CalendarKind;key:string;id:string;calendarId:string;title:string;location:string;start:number;end:number;allDay:boolean;day:string|null;recurring:boolean;status:string;participation:string;preview:string}
const zone='America/Sao_Paulo',weekdays=['SEG','TER','QUA','QUI','SEX','SÁB','DOM']
const mode=ref<'month'|'week'|'day'>('month'),anchor=ref(today()),selectedDay=ref(today()),calendars=ref<Calendar[]>([]),events=ref<Event[]>([]),hidden=ref<string[]>([]),busy=ref(false),error=ref(''),truncated=ref(false),selected=ref<Event|null>(null)
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function date(key:string){return new Date(key+'T12:00:00Z')}
function key(d:Date){return d.toISOString().slice(0,10)}
function add(day:string,n:number){const d=date(day);d.setUTCDate(d.getUTCDate()+n);return key(d)}
function monday(day:string){return add(day,-((date(day).getUTCDay()+6)%7))}
function midnight(day:string){return new Date(day+'T00:00:00-03:00').getTime()}
const first=computed(()=>mode.value==='month'?monday(anchor.value.slice(0,7)+'-01'):mode.value==='week'?monday(anchor.value):anchor.value)
const days=computed(()=>Array.from({length:mode.value==='month'?42:mode.value==='week'?7:1},(_,index)=>add(first.value,index)))
const label=computed(()=>{
  const format=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:mode.value==='month'?'long':'short',...(mode.value==='month'?{year:'numeric'}:mode.value==='day'?{weekday:'short',day:'numeric'}:{day:'numeric'})})
  return mode.value==='week'?format.formatRange(date(first.value),date(add(first.value,6))):format.format(date(anchor.value))
})
const visible=computed(()=>events.value.filter(e=>e.status!=='CANC'&&!hidden.value.includes(e.calendarId)))
const upcoming=computed(()=>onDay(selectedDay.value))
function onDay(day:string){return visible.value.filter(event=>eventOnDay(event,day))}
function time(ms:number){return new Intl.DateTimeFormat('pt-BR',{timeZone:zone,hour:'2-digit',minute:'2-digit'}).format(ms)}
function full(ms:number){return new Intl.DateTimeFormat('pt-BR',{timeZone:zone,dateStyle:'long',timeStyle:'short'}).format(ms)}
function color(id:string){const index=calendars.value.findIndex(c=>c.id===id);return calendars.value[index]?.color??calendarColors[Math.max(0,index)%calendarColors.length]!.value}
function eventColor(event:Event){return calendars.value.find(calendar=>calendar.id===event.calendarId)?.color??calendarKindColors[event.kind||'appointment']}
function toggle(id:string){hidden.value=hidden.value.includes(id)?hidden.value.filter(value=>value!==id):[...hidden.value,id]}
const slideDirection=ref(1)
function changeView(value:'month'|'week'|'day'){if(value===mode.value)return;anchor.value=selectedDay.value;slideDirection.value=['month','week','day'].indexOf(value)>['month','week','day'].indexOf(mode.value)?1:-1;mode.value=value}
function navigate(direction:number){slideDirection.value=direction;if(mode.value==='month'){const d=date(anchor.value.slice(0,7)+'-01');d.setUTCMonth(d.getUTCMonth()+direction);anchor.value=key(d)}else anchor.value=add(anchor.value,direction*(mode.value==='week'?7:1));selectedDay.value=anchor.value;selected.value=null}
function goToday(){anchor.value=today();selectedDay.value=anchor.value;selected.value=null}
let sequence=0,controller:AbortController|undefined
async function refresh(){
  const current=++sequence;controller?.abort();controller=new AbortController();busy.value=true;error.value='';selected.value=null
  try{const data=await $fetch<{calendars:Calendar[];events:Event[];truncated:boolean}>('/api/calendar/events',{query:{start:midnight(first.value),end:midnight(add(days.value.at(-1)!,1))},signal:controller.signal,retry:0,timeout:90000});if(current!==sequence)return;calendars.value=data.calendars;events.value=data.events;truncated.value=data.truncated}
  catch(e:any){if(current===sequence){events.value=[];error.value=e?.data?.statusMessage||'Não foi possível carregar o calendário. Tente atualizar.'}}
  finally{if(current===sequence)busy.value=false}
}
onMounted(()=>{anchor.value=today();selectedDay.value=anchor.value;void refresh()})
watch([first,mode],()=>{void refresh()})
onBeforeUnmount(()=>{sequence++;controller?.abort()})
useHubFeedback(saveNotice)
</script>
<template>
  <main class="grid min-h-[calc(100dvh-145px)] grid-cols-[210px_minmax(0,1fr)_260px] m-3 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] [&_button[aria-pressed]]:border-0! [&_button[aria-pressed]]:ring-0! [&_button[aria-pressed]]:shadow-none! [&_button[aria-pressed=true]]:text-[var(--blue)]! [&_button[aria-pressed=true]]:font-bold [&_button[aria-pressed]]:[text-shadow:0_1px_1px_#0002] [:root[data-reduced-motion=true]_&]:animate-none max-[1250px]:grid-cols-[180px_minmax(0,1fr)] max-[760px]:m-1.5 max-[760px]:grid-cols-1 max-[760px]:rounded-[10px]" aria-label="Calendário do Hub" :inert="showEditor">
    <aside class="calendar-navigation flex min-w-0 flex-col gap-3 border-r border-[var(--line)] bg-[var(--bg)] p-4 max-[760px]:border-r-0 max-[760px]:border-b">
      <div class="mb-2 hidden min-[761px]:block"><span class="text-[10px] font-semibold tracking-widest text-[var(--muted)]">SEU TEMPO, EM DIA</span><h1 class="my-3 text-2xl font-semibold">Calendário</h1><p class="text-xs leading-relaxed text-[var(--muted)]">Compromissos da sua conta.</p></div>
      <div class="calendar-navigation-actions grid grid-cols-1 gap-2 max-[760px]:grid-cols-2">
        <UButton class="calendar-navigation-button border-0! bg-(--soft)! text-(--blue)! hover:brightness-110" color="primary" variant="soft" icon="i-lucide-calendar-days" @click="goToday">Ir para hoje</UButton>
        <UButton class="calendar-navigation-button" icon="i-lucide-plus" :disabled="busy||!calendars.length" @click="createEvent">Novo compromisso</UButton>
      </div>
      <h2 class="mb-0 mt-5 text-xs font-semibold tracking-wide text-[var(--muted)]">Meus calendários</h2>
      <p v-if="!calendars.length&&!busy" class="text-xs text-[var(--muted)]">Nenhum calendário disponível.</p>
      <div v-for="calendar in calendars" :key="calendar.id" class="group/calendar-row flex min-w-0 items-center gap-1">
        <UCheckbox class="min-h-11 min-w-0 flex-1 py-2" :model-value="!hidden.includes(calendar.id)" :label="calendar.name" :style="{'--calendar-color':color(calendar.id)}" :ui="{base:'data-[state=checked]:bg-[var(--calendar-color)]! data-[state=checked]:ring-[var(--calendar-color)]!',wrapper:'min-w-0',label:'text-sm [overflow-wrap:anywhere]'}" @update:model-value="toggle(calendar.id)" />
        <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-pencil" class="min-h-11 min-w-11 shrink-0 justify-center p-0! text-(--muted) [@media(min-width:761px)_and_(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/calendar-row:opacity-100 group-focus-within/calendar-row:opacity-100" :ui="{leadingIcon:'size-3.5!'}" :aria-label="'Editar calendário '+calendar.name" @click="openCalendarSettings(calendar)" />
      </div>
      <UModal :open="!!editingCalendar" title="Editar calendário" :dismissible="!calendarSaving" @update:open="value=>{if(!value&&!calendarSaving)editingCalendar=null}">
        <template #body>
          <form class="space-y-4" @submit.prevent="saveCalendarSettings">
            <UFormField label="Nome do calendário">
              <UInput v-model="calendarName" class="w-full" :maxlength="80" :disabled="calendarSaving||Number(editingCalendar?.id)<256" required />
            </UFormField>
            <UFormField label="Cor do calendário">
              <div class="flex flex-wrap gap-2">
                <UButton v-for="option in calendarColors" :key="option.value" type="button" color="neutral" variant="outline" class="min-h-11" :aria-pressed="(calendarColor??color(editingCalendar?.id??''))===option.value" :disabled="calendarSaving" @click="calendarColor=option.value">
                  <span class="size-3 rounded-full" :style="{backgroundColor:option.value}" aria-hidden="true" />{{option.label}}
                  <UIcon v-if="(calendarColor??color(editingCalendar?.id??''))===option.value" name="i-lucide-check" class="size-4" />
                </UButton>
              </div>
            </UFormField>
            <UAlert v-if="calendarError" color="error" variant="soft" :description="calendarError" role="alert" />
            <UButton type="submit" :loading="calendarSaving" :disabled="calendarSaving||!calendarName.trim()">Salvar alterações</UButton>
          </form>
        </template>
      </UModal>
    </aside>
    <section class="min-w-0 overflow-hidden px-5 py-5 max-[760px]:px-3 max-[760px]:py-4" :aria-busy="busy">
      <div class="grid grid-cols-1 gap-3 min-[1100px]:grid-cols-[minmax(0,1fr)_auto_auto] min-[1100px]:items-center">
        <div class="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-2">
          <UButton color="neutral" variant="ghost" icon="i-lucide-chevron-left" class="size-11! border-0! bg-transparent! ring-0! hover:bg-(--soft)!" @click="navigate(-1)" aria-label="Período anterior" />
          <h2 class="m-0! min-w-0 text-center! text-lg! font-semibold normal-case! leading-snug! max-[760px]:text-base!">{{label}}</h2>
          <UButton color="neutral" variant="ghost" icon="i-lucide-chevron-right" class="size-11! border-0! bg-transparent! ring-0! hover:bg-(--soft)!" @click="navigate(1)" aria-label="Próximo período" />
        </div>
        <div class="flex min-w-0 items-center gap-2 min-[1100px]:contents">
          <div class="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-(--bg) p-1" role="group" aria-label="Visualização do calendário">
            <UButton v-for="view in ([['month','Mês'],['week','Semana'],['day','Dia']] as const)" :key="view[0]" color="neutral" variant="ghost" size="sm" class="min-h-11! border-0! px-3! ring-0! shadow-none! transition-colors hover:bg-(--soft)!" :class="mode===view[0]?'bg-(--soft)! text-(--blue)! font-semibold!':'bg-transparent! text-(--muted)!'" :aria-pressed="mode===view[0]" @click="changeView(view[0])">{{view[1]}}</UButton>
          </div>
          <UButton color="neutral" variant="ghost" icon="i-lucide-refresh-cw" class="min-h-11! min-w-11! border-0! ring-0! hover:bg-(--soft)!" @click="refresh" :disabled="busy" :loading="busy" aria-label="Atualizar calendário"><span class="hidden min-[1100px]:inline">{{busy?'Atualizando...':'Atualizar'}}</span></UButton>
        </div>
      </div><p v-if="saveNotice" class="my-1.5 flex shrink-0 items-center justify-between gap-2 rounded-[7px] bg-[var(--soft)] p-2.5 text-[11px] leading-[1.7] text-[var(--blue)]" role="status">{{saveNotice}}<UButton color="neutral" variant="ghost" size="xs" icon="i-lucide-x" @click="saveNotice=''" aria-label="Fechar confirmação" /></p><p class="my-[18px] flex flex-wrap justify-between gap-3 text-[10px] text-[var(--muted)]">Horários de Brasília · America/Sao_Paulo <span v-if="busy" role="status">Carregando compromissos...</span></p><p v-if="error" class="my-1.5 shrink-0 rounded-[7px] bg-[#fff0ed] p-2.5 text-[11px] leading-[1.7] text-[#913b2b]" role="alert">{{error}}</p><p v-if="truncated" class="border border-[var(--line)] bg-[var(--soft)] p-2.5 text-xs text-[var(--muted)]" role="status">Este período tem muitos eventos. Use Semana ou Dia para consultar um intervalo menor.</p>
      <div class="grid min-w-0 overflow-hidden"><Transition :css="motionAllowed" enter-active-class="transition duration-200 motion-reduce:transition-none" leave-active-class="transition duration-150 motion-reduce:transition-none" :enter-from-class="slideDirection>0?'translate-x-6 opacity-0':'-translate-x-6 opacity-0'" :leave-to-class="slideDirection>0?'-translate-x-6 opacity-0':'translate-x-6 opacity-0'"><div :key="mode+anchor" class="min-w-0 [grid-area:1/1]"><div v-if="mode==='month'" class="grid grid-cols-7 py-3 text-center text-[9px] font-[650] tracking-[.7px] text-[var(--muted)] max-[760px]:text-[8px]"><span v-for="day in weekdays" :key="day">{{day}}</span></div><div class="grid border-t border-l border-[var(--line)]" :class="[mode==='day'?'grid-cols-1':'grid-cols-7',{'max-[760px]:grid-cols-1':mode==='week'}]"><section v-for="day in days" :key="day" class="calendar-day relative min-w-0 cursor-pointer border-r border-b hover:bg-[color-mix(in_srgb,var(--muted)_8%,var(--surface))] hover:shadow-[inset_0_0_0_1px_var(--line)] data-[today=true]:bg-[color-mix(in_srgb,var(--calendar-today)_8%,var(--surface))] data-[today=true]:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--calendar-today)_50%,transparent)] data-[selected=true]:bg-(--soft) data-[selected=true]:shadow-[inset_0_0_0_2px_var(--blue)] data-[selected=true]:hover:bg-(--soft) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--blue) border-[var(--line)] p-1.5 transition-colors duration-150 motion-reduce:transition-none [:root[data-reduced-motion=true]_&]:transition-none max-[760px]:p-[3px]" tabindex="0" role="group" :data-selected="day===selectedDay" :data-today="day===today()" :aria-current="day===today()?'date':undefined" :aria-label="new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',dateStyle:'full'}).format(date(day))+' · '+onDay(day).length+' compromissos'+(day===selectedDay?' · selecionado':'')" @keydown.enter.self.prevent="selectedDay=day;selected=null" @keydown.space.self.prevent="selectedDay=day;selected=null" @click="selectedDay=day;selected=null" :class="[mode==='month'?'min-h-[116px] max-[760px]:min-h-16':'min-h-[480px] max-[760px]:min-h-0 max-[760px]:py-3',day===selectedDay?'bg-[var(--soft)]':day.slice(0,7)!==anchor.slice(0,7)?'bg-[var(--bg)]':'']"><div class="pointer-events-none mb-1 flex min-w-0 flex-col items-start max-[760px]:items-center" :class="{'opacity-45':day.slice(0,7)!==anchor.slice(0,7)}" aria-hidden="true"><small v-if="mode!=='month'" class="mb-1 text-xs font-medium text-(--muted)">{{weekdays[(date(day).getUTCDay()+6)%7]}}</small><span class="inline-grid size-8 place-items-center text-base font-semibold tabular-nums leading-none [text-shadow:0_1px_1px_#0002,0_2px_3px_#0001]" :class="day===today()?'rounded-full bg-(--calendar-today) text-(--surface) font-extrabold':day===selectedDay?'text-(--blue) font-extrabold':'text-(--ink)'">{{Number(day.slice(-2))}}</span><span v-if="day===today()" class="mt-1 text-[9px] font-bold tracking-[.08em] text-(--ink) max-[760px]:text-[8px]">HOJE</span></div><div v-if="mode==='month'" class="hidden min-h-3 items-center justify-center gap-1 max-[760px]:flex" aria-hidden="true"><span v-for="event in onDay(day).slice(0,3)" :key="event.key" class="size-1.5 rounded-full" :style="{backgroundColor:eventColor(event)}" /></div><UButton color="neutral" variant="ghost" v-for="event in onDay(day).slice(0,mode==='month'?3:100)" :key="event.key" class="relative mt-1 flex w-full min-w-0 flex-wrap items-center gap-[5px] rounded border-0 border-y border-l-[3px] border-l-[var(--event-color)]! border-t-[color-mix(in_srgb,var(--event-color)_20%,transparent)] border-b-[color-mix(in_srgb,var(--event-color)_28%,transparent)] bg-[color-mix(in_srgb,var(--event-color)_20%,var(--surface))]! hover:bg-[color-mix(in_srgb,var(--event-color)_30%,var(--surface))]! focus-visible:outline-[var(--event-color)] justify-start! text-(--ink)! px-[5px] py-1.5 text-left text-[10px] text-[var(--ink)] shadow-[0_2px_3px_#0000000a,0_5px_10px_#00000008,inset_0_1px_0_#ffffff30] transition-[transform,box-shadow] duration-160 ease-in-out hover:-translate-y-0.5 focus-visible:-translate-y-0.5 hover:shadow-[0_4px_5px_#00000012,0_8px_16px_#00000012,inset_0_1px_0_#ffffff40] focus-visible:shadow-[0_4px_5px_#00000012,0_8px_16px_#00000012,inset_0_1px_0_#ffffff40] active:translate-y-0 active:shadow-[inset_0_1px_3px_#00000012] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0 [:root[data-reduced-motion=true]_&]:transition-none [:root[data-reduced-motion=true]_&]:translate-y-0 [&>strong]:min-w-0 [&>strong]:truncate [&>strong]:font-[550] [&>span]:whitespace-nowrap [&>span]:text-[9px] [&>span]:text-[var(--muted)] max-[760px]:block max-[760px]:px-0.5 max-[760px]:py-1 max-[760px]:[&>span]:block max-[760px]:[&>span]:text-[8px] max-[760px]:[&>strong]:block max-[760px]:[&>strong]:text-[9px]" :class="[{'line-through opacity-50':event.status==='CANC'},mode==='week'?'flex-col items-start [&>strong]:whitespace-normal':mode==='month'?'max-[760px]:hidden':mode==='day'?'max-w-[600px] p-3.5 gap-4 max-[760px]:p-3.5':'']" :style="{'--event-color':eventColor(event)}" @click.stop="selectedDay=day;selected=event" :title="calendarKinds[event.kind||'appointment']+' · '+event.title"><span>{{event.allDay?'Dia inteiro':time(event.start)}}</span><strong>{{event.title}}</strong><small class="w-full pl-0.5 text-[9px] font-medium text-[var(--muted)]">{{calendarKinds[event.kind||'appointment']}}</small></UButton><UButton color="neutral" variant="ghost" v-if="mode==='month'&&onDay(day).length>3" class="border-0 bg-transparent px-0.5 py-1 text-[9px] text-[var(--muted)] max-[760px]:text-[8px]" @click="selectedDay=day;selected=null">+{{onDay(day).length-3}} compromissos</UButton><p v-if="mode!=='month'&&!onDay(day).length" class="my-5 text-[10px] text-[var(--muted)]">Sem compromissos</p></section></div></div></Transition></div>
    </section>
    <aside class="min-w-0 border-l border-[var(--line)] bg-[linear-gradient(160deg,var(--bg),var(--surface))] px-5 py-[26px] [overflow-wrap:anywhere] [&>h2]:mt-3 [&>h2]:mb-2 [&>h2]:text-[22px] [&>h2]:leading-[1.3] [&>dl]:text-xs [&>dl]:leading-[1.7] [&>dl_dt]:mt-[18px] [&>dl_dt]:text-[10px] [&>dl_dt]:text-[var(--muted)] [&>dl_dd]:mx-0 [&>dl_dd]:my-1 max-[1250px]:col-span-full max-[1250px]:border-t max-[1250px]:border-l-0 max-[1250px]:p-5 max-[1250px]:[&>h2]:text-[19px] max-[760px]:px-4" aria-label="Agenda e detalhes"><template v-if="selected"><UButton color="neutral" variant="ghost" class="mb-[25px] text-[10px]" @click="selected=null">Voltar à agenda do dia</UButton><span class="block text-[8px] font-bold tracking-[1.8px] text-[var(--muted)]" :style="{color:calendarKindColors[selected.kind||'appointment']}">{{calendarKinds[selected.kind||'appointment']}}</span><h2>{{selected.title}}</h2><dl><dt>Calendário</dt><dd>{{calendars.find(c=>c.id===selected?.calendarId)?.name}}</dd><dt>Quando</dt><dd v-if="selected.allDay">Dia inteiro · {{selected.day||selectedDay}}</dd><dd v-else>{{full(selected.start)}}<br>até {{full(selected.end)}}</dd><template v-if="selected.location"><dt>Local</dt><dd>{{selected.location}}</dd></template><dt>Situação</dt><dd>{{selected.status==='CANC'?'Cancelado':selected.status==='TENT'?'Provisório':'Agendado'}}{{selected.recurring?' · Recorrente':''}}</dd></dl><CalendarEventPreview :key="selected.id" :id="selected.id" /><UButton icon="i-lucide-pencil" variant="outline" @click="editEvent(selected.id)">Detalhes e edição</UButton><p class="text-[11px] leading-[1.8] text-[var(--muted)]">Eventos de outros organizadores ou com recursos ainda não suportados ficam somente leitura.</p></template><template v-else><span class="block text-[8px] font-bold tracking-[1.8px] text-[var(--muted)]">SUA AGENDA</span><h2>{{new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',day:'numeric',month:'long'}).format(date(selectedDay))}}</h2><p class="text-[11px] leading-[1.8] text-[var(--muted)]">{{upcoming.length}} compromisso(s)</p><UButton color="neutral" variant="ghost" v-for="event in upcoming" :key="event.key" class="mt-3 flex w-full flex-col items-start gap-2 border border-[var(--line)] border-l-[3px] border-l-[var(--event-color)]! bg-[var(--surface)] p-3.5 text-left [&>small]:text-[10px] [&>small]:text-[var(--muted)] [&>strong]:text-xs [&>span]:text-[10px] [&>span]:text-[var(--muted)] motion-safe:transition-[background-color,transform,box-shadow] motion-safe:duration-180 motion-safe:hover:-translate-y-px motion-safe:hover:shadow-[0_4px_14px_#0002] [:root[data-reduced-motion=true]_&]:transition-none [:root[data-reduced-motion=true]_&]:translate-y-0 max-[760px]:min-h-14" @click="selected=event" :style="{'--event-color':eventColor(event)}"><small>{{event.allDay?'Dia inteiro':time(event.start)+' – '+time(event.end)}}</small><strong>{{event.title}}</strong><small class="w-full pl-0.5 text-[9px] font-medium text-[var(--muted)]">{{calendarKinds[event.kind||'appointment']}}</small><span v-if="event.location">{{event.location}}</span></UButton><div v-if="!upcoming.length&&!busy" class="mt-[50px] text-[var(--muted)] [&>svg]:size-8 [&>svg]:text-[var(--blue)] [&>h3]:text-[15px] [&>h3]:text-[var(--ink)] [&>p]:text-xs [&>p]:leading-[1.8] max-[1250px]:mt-5"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 12 3 3 7-7"/><circle cx="12" cy="12" r="9"/></svg><h3>Espaço para o seu dia</h3><p>Nenhum compromisso nos calendários selecionados.</p></div></template></aside>
    <Teleport to="body"><CalendarEventEditor v-if="showEditor" :calendars="calendars" :day="selectedDay" :id="editId" @close="showEditor=false" @saved="saveNotice='Agenda atualizada. Confira os compromissos e os avisos aos participantes.';refresh()" /></Teleport>
  </main>
</template>
