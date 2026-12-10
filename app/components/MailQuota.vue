<script setup lang="ts">
const quota=ref<{used:number|null;limit:number|null;unlimited:boolean;percent:number|null}|null>(null),busy=ref(false),error=ref('')
function size(bytes:number){return new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(bytes/1024**3)+' GB'}
async function refresh(){if(busy.value)return;busy.value=true;error.value='';try{quota.value=await $fetch<{used:number|null;limit:number|null;unlimited:boolean;percent:number|null}>('/api/mail/quota',{retry:0})}catch{error.value='Armazenamento indisponível'}finally{busy.value=false}}
onMounted(refresh)
</script>
<template>
  <section class="mail-quota mt-auto border-t border-[var(--line)] px-1 py-3 text-xs text-[var(--muted)]" aria-label="Armazenamento da caixa" :aria-busy="busy">
    <div class="flex items-center justify-between gap-2">
      <strong class="text-xs font-semibold">Armazenamento</strong>
      <UTooltip text="Atualizar armazenamento"><UButton color="neutral" variant="ghost" icon="i-lucide-refresh-cw" :loading="busy" :disabled="busy" @click="refresh" aria-label="Atualizar armazenamento" /></UTooltip>
    </div>
    <p v-if="error" role="status" class="mt-2 text-xs leading-relaxed">{{error}}</p>
    <template v-else-if="quota">
      <UProgress v-if="quota.percent!==null" :model-value="quota.percent" :max="100" :color="quota.percent>=90?'warning':'primary'" aria-label="Espaço utilizado" class="mt-2" />
      <p class="mt-2 text-xs leading-relaxed">{{quota.used===null?'Uso não informado':size(quota.used)+' utilizados'}}{{quota.unlimited?' · Sem limite definido':quota.limit===null?' · Limite não informado':' de '+size(quota.limit)}}</p>
    </template>
    <USkeleton v-else class="mt-2 h-3 w-full rounded-full" aria-label="Consultando armazenamento" />
  </section>
</template>
