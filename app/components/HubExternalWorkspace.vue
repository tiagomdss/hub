<script setup lang="ts">
import type { ExternalHubApp } from '~~/shared/external-hub-app'

const props = defineProps<{ app: ExternalHubApp }>()
const origin = computed(() => new URL(props.app.url).origin)
</script>

<template>
  <main class="mx-2 mb-2 flex h-[calc(100dvh-6rem)] min-h-80 flex-col overflow-hidden rounded-xl border border-(--line) bg-(--surface) sm:mx-4" :aria-label="app.label">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-(--line) px-3 py-2 sm:px-5">
      <div class="flex min-w-0 items-center gap-2 text-sm">
        <UIcon name="i-lucide-globe" aria-hidden="true" class="size-4 shrink-0 text-(--muted)" />
        <span class="truncate text-(--muted)" dir="ltr" :title="origin">{{ origin }}</span>
      </div>
      <a :href="app.url" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
        :aria-label="app.label + ': abrir em nova aba'" class="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-semibold text-(--blue) hover:bg-(--soft)">
        Abrir em nova aba <UIcon name="i-lucide-external-link" aria-hidden="true" class="size-4" />
      </a>
    </div>
    <iframe :key="app.id + app.url" :src="app.url" :title="app.label" referrerpolicy="no-referrer"
      sandbox="allow-forms allow-scripts" allow="camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"
      class="block min-h-0 w-full flex-1 border-0 bg-(--surface)" />
    <p class="m-0! border-t border-(--line) px-3 py-2 text-xs! text-(--muted) sm:px-5">Não apareceu aqui ou precisa entrar no sistema? Use “Abrir em nova aba”.</p>
  </main>
</template>
