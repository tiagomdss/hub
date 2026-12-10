<script setup lang="ts">
type ReplyMode = 'reply' | 'replyAll' | 'forward'
defineEmits<{compose:[mode:ReplyMode]}>()
const actions = [
  {mode:'reply',label:'Responder',icon:'i-lucide-reply'},
  {mode:'replyAll',label:'Responder a todos',icon:'i-lucide-reply-all'},
  {mode:'forward',label:'Encaminhar',icon:'i-lucide-forward'},
] as const
</script>
<template>
  <UTooltip v-for="action in actions" :key="action.mode" :text="action.label">
    <UButton type="button" color="neutral" variant="ghost" :icon="action.icon" :aria-label="action.label" class="size-11 shrink-0 justify-center" @click="$emit('compose',action.mode)" />
  </UTooltip>
</template>
