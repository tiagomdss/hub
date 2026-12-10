<script setup lang="ts">
const emit=defineEmits<{open:[room:string]}>()
const {total,items,status,notice,refresh,synced}=useChatRealtime()
const emptyTitle=computed(()=>!synced.value?'Consultando notificações…':notice.value?'Atualização pendente':status.value==='connected'?'Tudo em dia por aqui':'Sem novas mensagens na última atualização')
const expanded=ref(false),root=ref<HTMLElement>()
const animate=ref(false)
let animationTimer:ReturnType<typeof setTimeout>|undefined
watch(total,(count,previous)=>{if(count>previous){clearTimeout(animationTimer);animate.value=true;animationTimer=setTimeout(()=>animate.value=false,650)}})
onBeforeUnmount(()=>clearTimeout(animationTimer))
function close(){expanded.value=false;root.value?.querySelector<HTMLButtonElement>('button')?.focus()}
function outside(event:PointerEvent){if(root.value&&!root.value.contains(event.target as Node))expanded.value=false}
onMounted(()=>document.addEventListener('pointerdown',outside))
onBeforeUnmount(()=>document.removeEventListener('pointerdown',outside))
function open(room:string){close();emit('open',room)}
const connection=computed(()=>status.value==='connected'?'Conectado em tempo real':status.value==='expired'?'Reconecte sua conta':status.value==='connecting'?'Conectando…':status.value==='reconnecting'?'Reconectando…':'Desconectado')
</script>
<template>
  <div ref="root" class="relative" @keydown.esc.stop="close">
    <UButton type="button" color="neutral" variant="outline" class="relative size-11 rounded-xl border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]" :aria-label="'Notificações do Chat'+(total?': '+total+' mensagens não lidas':'')" :aria-expanded="expanded" aria-controls="hub-notification-panel" @click="expanded=!expanded;expanded&&refresh()">
      <UIcon name="i-lucide-bell" class="size-5 transition-transform motion-reduce:transition-none" :class="{ 'rotate-12 motion-reduce:rotate-0': animate }" />
      <UBadge v-if="total" size="xs" class="absolute -right-1 -top-1 min-w-5 justify-center rounded-full border-2 border-[var(--surface)]">{{ total>99?'99+':total }}</UBadge>
    </UButton>
    <section v-if="expanded" id="hub-notification-panel" class="fixed inset-x-3 top-[115px] z-[130] flex max-h-[calc(100dvh-131px)] flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-left text-[var(--ink)] shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+13px)] sm:max-h-[70dvh] sm:w-[380px] sm:max-w-[calc(100vw-24px)]" aria-label="Notificações do Chat">
      <div class="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--line)] bg-gradient-to-br from-[var(--soft)] to-[var(--surface)] p-5">
        <div class="min-w-0"><span class="text-[9px] tracking-[2px] text-[var(--muted)]">HUB NTL</span><h2 class="mb-0 mt-2 text-xl tracking-tight">Suas notificações<span class="text-[var(--blue)]">.</span></h2></div>
        <UButton type="button" color="neutral" variant="outline" icon="i-lucide-x" aria-label="Fechar notificações" class="size-11 shrink-0" @click="close" />
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--line)] px-5 py-2 text-xs text-[var(--muted)]">
        <span class="size-1.5 shrink-0 rounded-full" :class="status==='connected'?'bg-[var(--blue)]':'bg-[var(--muted)]'" aria-hidden="true"></span>
        {{ connection }}
        <UButton type="button" variant="ghost" size="sm" class="ml-auto" @click="refresh">Atualizar</UButton>
      </div>
      <UAlert v-if="notice" color="warning" variant="soft" :description="notice" class="shrink-0 rounded-none" role="status" />
      <div class="min-h-0 overflow-y-auto overscroll-contain">
        <UButton v-for="item in items" :key="item.room" type="button" color="neutral" variant="ghost" class="flex w-full justify-start gap-3 rounded-none border-b border-[var(--line)] px-5 py-4 text-left hover:bg-[var(--soft)]" @click="open(item.room)">
          <UAvatar :text="item.title?.trim().slice(0,1).toUpperCase()||'C'" alt="" class="size-10 shrink-0 rounded-xl bg-[var(--soft)] text-[var(--blue)]" />
          <span class="grid min-w-0 flex-1 gap-1"><strong class="truncate text-xs">{{ item.title }}</strong><small class="text-[10px] font-normal text-[var(--muted)]">{{ item.unread }} {{ item.unread===1?'mensagem não lida':'mensagens não lidas' }}</small></span>
          <UBadge variant="soft" size="xs" class="shrink-0">{{ item.unread>99?'99+':item.unread }}</UBadge>
        </UButton>
        <div v-if="!items.length" class="px-6 py-8 text-center">
          <UIcon name="i-lucide-check" class="mb-4 size-10 rounded-xl bg-[var(--soft)] p-2 text-[var(--blue)]" />
          <strong class="block text-sm">{{ emptyTitle }}</strong>
          <p class="text-xs leading-7 text-[var(--muted)]">As novas mensagens das suas conversas aparecem neste espaço.</p>
        </div>
      </div>
      <footer class="shrink-0 border-t border-[var(--line)] bg-[var(--bg)] px-5 py-4 text-[10px] leading-5 text-[var(--muted)]">Somente conversas do ID NTL · Sem prévia do conteúdo</footer>
    </section>
  </div>
</template>
