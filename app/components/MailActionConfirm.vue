<script setup lang="ts">
withDefaults(defineProps<{title:string;description:string;confirmLabel:string;trash:boolean;destructive?:boolean;cancelLabel?:string;eyebrow?:string}>(),{cancelLabel:'Cancelar',eyebrow:'ORGANIZAR CORREIO'})
const emit = defineEmits<{answer:[confirmed:boolean]}>()
const cancel = ref<{ $el: HTMLButtonElement } | null>(null)
let origin: HTMLElement | null = null
let answered = false
onBeforeMount(() => { origin = document.activeElement instanceof HTMLElement ? document.activeElement : null })
function answer(confirmed: boolean) {
  if (answered) return
  answered = true
  emit('answer', confirmed)
}
function focusCancel(event: Event) {
  event.preventDefault()
  cancel.value?.$el.focus()
}
function restoreFocus(event?: Event) {
  event?.preventDefault()
  // Callers must remove inert before the original control can receive focus.
  void nextTick(() => { if (origin?.isConnected) origin.focus() })
}
onBeforeUnmount(() => restoreFocus())
</script>

<template>
  <UModal
    :open="true"
    :portal="false"
    :close="false"
    :transition="false"
    :title="title"
    :description="description"
    :content="{ onOpenAutoFocus: focusCancel, onCloseAutoFocus: restoreFocus }"
    :ui="{
      overlay: 'z-[400] bg-[#081426]/45 backdrop-blur-sm',
      content: 'z-[400] w-[calc(100%_-_40px)] max-w-[440px] max-h-[calc(100dvh-40px)] overflow-y-auto rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-2xl sm:p-[30px]',
    }"
    @update:open="value => { if (!value) answer(false) }"
  >
    <template #content>
      <div aria-hidden="true" class="mb-[22px] grid size-[58px] place-items-center rounded-[18px] border border-[var(--line)] bg-[var(--soft)] text-[var(--blue)]">
        <UIcon :name="trash || destructive ? 'i-lucide-trash-2' : 'i-lucide-folder-input'" class="size-7" />
      </div>
      <span class="text-[9px] font-bold tracking-[1.7px] text-[var(--muted)]">{{ eyebrow }}</span>
      <h2 class="mt-2.5 mb-3 text-2xl leading-tight font-semibold tracking-tight">{{ title }}</h2>
      <p class="m-0 text-sm leading-relaxed break-words text-[var(--muted)]">{{ description }}</p>
      <div v-if="trash" class="mt-[18px] rounded-lg border border-[var(--line)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--muted)]">Você poderá recuperar as mensagens na Lixeira. Nada será excluído permanentemente.</div>
      <footer class="mt-7 flex flex-col-reverse justify-end gap-2.5 sm:flex-row">
        <UButton ref="cancel" type="button" color="neutral" variant="ghost" class="min-h-11 justify-center" @click="answer(false)">{{ cancelLabel }}</UButton>
        <UButton type="button" :color="destructive ? 'error' : 'primary'" trailing-icon="i-lucide-arrow-right" class="min-h-11 justify-center" @click="answer(true)">{{ confirmLabel }}</UButton>
      </footer>
    </template>
  </UModal>
</template>
