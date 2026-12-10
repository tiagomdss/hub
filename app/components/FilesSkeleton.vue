<script setup lang="ts">
withDefaults(defineProps<{rows?:number;label?:string}>(),{rows:4,label:'Carregando arquivos'})
</script>
<template>
  <div class="files-skeleton px-3 md:px-5" role="status" :aria-label="label">
    <div v-for="row in Math.min(Math.max(rows,1),8)" :key="row" class="skeleton-row flex min-h-25 items-center gap-3 border-t border-[var(--line)] md:min-h-[85px] md:gap-4" aria-hidden="true">
      <USkeleton class="h-11 w-10 shrink-0 rounded-xl motion-reduce:animate-none" />
      <div class="grid min-w-0 flex-1 gap-2.5"><USkeleton class="h-3 max-w-80 w-[85%] md:w-[65%] motion-reduce:animate-none" /><USkeleton class="h-2.5 max-w-48 w-[65%] md:w-[40%] motion-reduce:animate-none" /></div>
      <USkeleton class="h-10 w-11 shrink-0 rounded-xl md:w-25 motion-reduce:animate-none" />
    </div>
  </div>
</template>
