<script setup lang="ts">
import type { HubApp, HubAppId } from '~~/shared/hub-apps'
import type { ExternalHubApp } from '~~/shared/external-hub-app'

const props = defineProps<{ apps:HubApp[]; externalApps?:ExternalHubApp[]; current:string }>()
const emit = defineEmits<{ navigate:[id:HubAppId]; openExternal:[id:string] }>()
const opened=ref(false), root=ref<HTMLElement|null>(null), trigger=ref<HTMLButtonElement|null>(null)
const id=useId()
const tileClass='group flex! min-h-[74px] flex-col items-center justify-center gap-2 rounded-xl! border-transparent! bg-transparent! p-1! text-center text-xs! leading-tight font-semibold text-(--ink)! hover:bg-(--bg)! aria-[current=page]:border-(--line)! aria-[current=page]:bg-(--soft)! focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-(--blue) min-w-0 border border-solid no-underline'
const iconPaths:Record<ExternalHubApp['icon'],string>={
  globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M2 12h20 M12 2a16 16 0 0 1 0 20 16 16 0 0 1 0-20z',
  pen:'m14 5 5 5 M4 20l5-1 12-12-4-4L5 15z',
  book:'M3 4q5-1 9 2 4-3 9-2v14q-5-1-9 2-4-3-9-2z M12 6v14',
  briefcase:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0',
  users:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M3 20v-2a7 4 0 0 1 14 0v2 M17 5a4 4 0 0 1 0 7 M19 15q3 1 3 5'
}

function buttons() {
  return Array.from(root.value?.querySelectorAll<HTMLElement>('[data-hub-app]') ?? [])
}
async function openPanel() {
  opened.value=true
  await nextTick()
  const list=buttons()
  ;(list.find(button=>button.dataset.hubApp===props.current) ?? list[0])?.focus()
}
function closePanel(restore=false) {
  if (!opened.value) return
  opened.value=false
  if (restore) trigger.value?.focus()
}
function select(app:HubAppId) {
  closePanel(true)
  emit('navigate',app)
}
function selectExternal(app:ExternalHubApp) {
  closePanel(true)
  if(app.mode==='embed')emit('openExternal',app.id)
}
function navigate(event:KeyboardEvent) {
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closePanel(true);return}
  const list=buttons(), index=list.indexOf(document.activeElement as HTMLElement)
  if(index<0 || !list.length) return
  const jump:Record<string,number>={ArrowRight:1,ArrowLeft:-1,ArrowDown:3,ArrowUp:-3}
  const by=jump[event.key]
  if(by===undefined && event.key!=='Home' && event.key!=='End')return
  const target=event.key==='Home'?0:event.key==='End'?list.length-1:Math.min(list.length-1,Math.max(0,index+(by??0)))
  event.preventDefault()
  list[target]?.focus()
}
function handleOutside(event:PointerEvent) {
  if(event.target instanceof Node && !root.value?.contains(event.target))closePanel()
}
function handleBlur(event:FocusEvent) {
  if(event.relatedTarget instanceof Node && !root.value?.contains(event.relatedTarget))closePanel()
}
watch(opened, (open, _, onCleanup)=>{
  if(!open)return
  document.addEventListener('pointerdown',handleOutside)
  onCleanup(()=>document.removeEventListener('pointerdown',handleOutside))
})
watch(()=>props.current,()=>closePanel())
</script>

<template>
  <div ref="root" class="relative shrink-0" @focusout="handleBlur" @keydown="navigate">
    <button ref="trigger" type="button" aria-label="Aplicativos do Hub" title="Aplicativos do Hub"
      :aria-expanded="opened" :aria-controls="id"
      class="grid! size-11! place-items-center rounded-xl! border-transparent! bg-transparent! p-0! text-(--ink)! hover:bg-(--soft)! aria-expanded:bg-(--soft)! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--blue)"
      @click="opened?closePanel():openPanel()" @keydown.down.prevent="openPanel">
      <svg viewBox="0 0 24 24" class="size-[22px]!" aria-hidden="true" focusable="false">
        <circle v-for="n in 9" :key="n" :cx="5+(n-1)%3*7" :cy="5+Math.floor((n-1)/3)*7" r="1.8" fill="currentColor" stroke="none"/>
      </svg>
    </button>
    <nav v-show="opened" :id="id" aria-label="Aplicativos do Hub"
      class="absolute top-[calc(100%+6px)] left-0 z-[150] w-[18rem] max-w-[calc(100vw-2rem)] max-h-[65dvh] overflow-y-auto rounded-2xl border border-(--line) bg-(--surface) p-3 text-(--ink) shadow-xl">
      <p class="m-0! px-2 pb-3 pt-1 text-xs! font-semibold text-(--muted)">Aplicativos do Hub</p>
      <div class="grid grid-cols-3 gap-1">
        <button v-for="app in apps" :key="app.id" :data-hub-app="app.id" :aria-current="app.id===current?'page':undefined"
          :class="tileClass"
          type="button" @click="select(app.id)">
          <svg viewBox="0 0 24 24" class="size-[22px]! shrink-0" aria-hidden="true" focusable="false"><path :d="app.path" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>{{app.label}}</span>
        </button>
        <component :is="app.mode==='embed' ? 'button' : 'a'" v-for="app in externalApps" :key="'app/'+app.id"
          :data-hub-app="'app/'+app.id" :class="tileClass" :aria-current="current==='app/'+app.id ? 'page' : undefined"
          :title="app.description || app.label" :type="app.mode==='embed' ? 'button' : undefined"
          :href="app.mode==='new-tab' ? app.url : undefined" :target="app.mode==='new-tab' ? '_blank' : undefined"
          :rel="app.mode==='new-tab' ? 'noopener noreferrer' : undefined" :referrerpolicy="app.mode==='new-tab' ? 'no-referrer' : undefined"
          @click="selectExternal(app)">
          <svg viewBox="0 0 24 24" class="size-[22px]! shrink-0" aria-hidden="true" focusable="false">
            <path :d="iconPaths[app.icon] || iconPaths.globe" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span class="max-w-full [overflow-wrap:anywhere]">{{app.label}}<span v-if="app.mode==='new-tab'" aria-hidden="true"> ↗</span></span>
          <span v-if="app.mode==='new-tab'" class="sr-only">Abre em nova aba</span>
        </component>
      </div>
    </nav>
  </div>
</template>
