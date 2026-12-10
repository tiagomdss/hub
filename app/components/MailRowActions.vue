<script setup lang="ts">
defineProps<{flagged?:boolean;unread?:boolean;grouped?:boolean;disabled?:boolean}>()
const emit=defineEmits<{action:[value:'flag'|'unflag'|'read'|'unread'|'trash']}>()
</script>
<template>
  <div class="message-quick-actions flex shrink-0 flex-row items-center gap-2 self-center max-[760px]:ml-auto max-[760px]:px-2 max-[760px]:pb-1.5 [&_button]:size-11 [&_button]:justify-center motion-reduce:[&_button]:transition-none" :aria-label="grouped?'Ações na conversa desta pasta':'Ações na mensagem'" role="group" @dragstart.stop.prevent>
    <UButton type="button" variant="ghost" color="neutral" icon="i-lucide-star" :class="flagged?'text-warning!':undefined" :disabled="disabled" :aria-label="flagged?'Remover favorito':'Favoritar'" :title="flagged?'Remover favorito':'Favoritar'" :aria-pressed="!!flagged" @click.stop="emit('action',flagged?'unflag':'flag')" />
    <UButton type="button" variant="ghost" color="neutral" :icon="unread?'i-lucide-mail-open':'i-lucide-mail'" :disabled="disabled" :aria-label="unread?'Marcar como lida':'Marcar como não lida'" :title="unread?'Marcar como lida':'Marcar como não lida'" @click.stop="emit('action',unread?'read':'unread')" />
    <UButton type="button" variant="ghost" color="neutral" icon="i-lucide-trash-2" :disabled="disabled" aria-label="Mover para lixeira" title="Mover para lixeira" @click.stop="emit('action','trash')" />
  </div>
</template>
