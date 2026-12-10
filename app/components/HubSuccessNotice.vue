<script setup lang="ts">
defineProps<{ title: string; description: string }>()
const emit = defineEmits<{ close: [] }>()
let origin: HTMLElement | null = null
function rememberFocus() {
  origin = document.activeElement instanceof HTMLElement ? document.activeElement : null
}
function restoreFocus(event: Event) {
  if (origin?.isConnected) {
    event.preventDefault()
    origin.focus()
  }
}
</script>

<template>
  <UModal
    :open="true"
    :title="title"
    :description="description"
    :close="false"
    :transition="false"
    :content="{ onOpenAutoFocus: rememberFocus, onCloseAutoFocus: restoreFocus, onPointerDownOutside: (event: Event) => event.preventDefault(), onInteractOutside: (event: Event) => event.preventDefault() }"
    :ui="{
      overlay: 'z-[230] bg-[#081426]/60 backdrop-blur-[7px]',
      content: 'z-[230] w-[calc(100%-2.5rem)] max-w-110 max-h-[90dvh] overflow-y-auto rounded-[22px] border border-(--line) bg-(--surface) p-7.5 text-(--ink) shadow-[0_28px_90px_#0004] ring-0'
    }"
    @update:open="(open) => { if (!open) emit('close') }"
  >
    <template #content>
      <span class="mb-5.5 grid size-14 place-items-center rounded-2xl bg-(--soft) text-(--blue)" aria-hidden="true">
        <UIcon name="i-lucide-circle-check" class="size-7.5" />
      </span>
      <small class="text-[9px] tracking-[1.5px] text-(--muted)">CONFIRMADO PELO SERVIDOR</small>
      <h2 class="my-3 text-[26px] leading-snug font-bold">{{ title }}</h2>
      <p class="text-sm leading-7 text-(--muted) [overflow-wrap:anywhere]">{{ description }}</p>
      <UButton type="button" block class="mt-3.5 justify-center bg-(--blue) p-3 text-(--bg) font-semibold hover:bg-(--blue) focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-(--blue)" @click="emit('close')">Concluir</UButton>
    </template>
  </UModal>
</template>
