<script setup lang="ts">
import {chatReceipt,type ChatMessage} from '~~/shared/chat'
const props=defineProps<{message:ChatMessage}>()
const emit=defineEmits<{retry:[]}>()
const receipt=computed(()=>chatReceipt(props.message))
</script>
<template>
  <span class="chat-receipt inline-flex items-center gap-1 text-xs leading-relaxed" :class="[receipt.state,receipt.state==='read'?'text-[var(--blue)]':'text-[var(--muted)]']" :title="receipt.label" :aria-label="receipt.label">
    <Transition enter-active-class="transition duration-150 motion-reduce:transition-none" leave-active-class="transition duration-150 motion-reduce:transition-none" enter-from-class="scale-75 opacity-0" leave-to-class="scale-75 opacity-0" mode="out-in"><UIcon :key="receipt.state" :name="receipt.state==='sending'?'i-lucide-clock':receipt.state==='uncertain'?'i-lucide-circle-alert':receipt.state==='read'||receipt.state==='delivered'?'i-lucide-check-check':'i-lucide-check'" class="size-5 shrink-0" :class="{'animate-pulse motion-reduce:animate-none':receipt.state==='sending'}" aria-hidden="true" /></Transition>
    <UButton v-if="receipt.state==='uncertain'" icon="i-lucide-refresh-cw" color="neutral" variant="ghost" aria-label="Tentar enviar novamente" title="Tentar enviar novamente" @click="emit('retry')" />
  </span>
</template>
