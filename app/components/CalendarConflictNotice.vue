<script setup lang="ts">
defineProps<{message:string}>()
const emit=defineEmits<{close:[]}>()
const button=ref<{ $el: HTMLButtonElement }|null>(null)
onMounted(()=>button.value?.$el.focus())
function keys(event:KeyboardEvent){
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();emit('close')}
  if(event.key==='Tab'){event.preventDefault();button.value?.$el.focus()}
}
</script>
<template>
  <div class="fixed inset-0 z-[230] grid place-items-center bg-[#081426]/60 p-5 backdrop-blur-[7px]" @keydown="keys">
    <section class="max-h-[90dvh] w-full max-w-117.5 overflow-auto rounded-[20px] border border-(--line) bg-(--surface) p-7.5 text-(--ink) shadow-[0_28px_90px_#0005]" role="alertdialog" aria-modal="true" aria-labelledby="conflict-title" aria-describedby="conflict-description">
      <div class="mb-5 grid size-13 place-items-center rounded-[14px] bg-(--soft) text-(--blue)" aria-hidden="true"><UIcon name="i-lucide-calendar-x" class="size-7" /></div>
      <small class="text-[9px] tracking-[1.6px] text-(--muted)">CONFLITO NA AGENDA</small>
      <h2 id="conflict-title" class="mt-3 mb-4.5 text-2xl leading-snug">Esse horário já está ocupado</h2>
      <p id="conflict-description" class="text-sm leading-7 [overflow-wrap:anywhere]">{{message}}</p>
      <p class="my-5 rounded-[10px] border border-(--line) bg-(--bg) p-3.5 text-xs leading-relaxed text-(--muted)">O agendamento não foi salvo e nenhum convite foi enviado. Seus dados continuam preenchidos; escolha outro horário para continuar.</p>
      <UButton ref="button" type="button" block class="justify-center p-3 text-[13px] font-semibold" @click="emit('close')">Voltar e ajustar horário</UButton>
    </section>
  </div>
</template>
