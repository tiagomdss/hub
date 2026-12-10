<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const props = defineProps<{ account: string }>()
const emit = defineEmits<{ settings: []; logout: [] }>()
type Profile = { name: string; photo: string | null; fallbackPhoto?: string | null }

const profile = ref<Profile | null>(null)
const photoFailed = ref(false)
const name = computed(() => profile.value?.name || props.account.split('@')[0] || 'Minha conta')
const initials = computed(() => name.value.split(/[\s.]+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase())
const photo = computed(() => photoFailed.value ? undefined : profile.value?.photo || undefined)
const items = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: props.account }],
  [
    { label: 'Configurações do Hub', icon: 'i-lucide-sliders-horizontal', onSelect: () => emit('settings') },
    { label: 'Sair', icon: 'i-lucide-log-out', onSelect: () => emit('logout') },
  ],
])

function onPhotoError() {
  const fallback = profile.value?.fallbackPhoto
  if (fallback && profile.value && profile.value.photo !== fallback) {
    profile.value.photo = fallback
  } else {
    photoFailed.value = true
  }
}

onMounted(async () => {
  try {
    profile.value = await $fetch<Profile>('/api/hub/profile', { retry: 0 })
  } catch {
    // Keep the account name and initials when the authenticated profile is unavailable.
  }
})
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ align: 'end', sideOffset: 10, collisionPadding: 12 }"
    :ui="{
      content: 'hub-ui-menu hub-profile-menu w-72 max-w-[calc(100vw-24px)] max-h-[var(--reka-dropdown-menu-content-available-height)] overflow-y-auto rounded-2xl p-2 shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-left-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none',
      label: 'whitespace-normal break-all px-3 py-3 text-xs font-medium text-[var(--muted)]',
      item: 'min-h-11 border-0! bg-transparent! px-3! py-2.5! text-sm! font-medium! text-[var(--ink)]! shadow-none! data-[highlighted]:bg-[var(--soft)]! data-[highlighted]:text-[var(--blue)]!',
      itemLeadingIcon: 'size-[18px] shrink-0 text-[var(--muted)]',
    }"
  >
    <UButton
      type="button"
      color="neutral"
      variant="ghost" :ui="{base:'border-0! ring-0! shadow-none!'}"
      :aria-label="'Menu da conta: ' + name"
      class="hub-profile-trigger min-h-11 min-w-11 flex-row gap-3 rounded-2xl border-0 bg-transparent px-3 py-2 text-[var(--ink)] hover:bg-[var(--soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] motion-reduce:transition-none motion-reduce:transform-none"
    >
      <UAvatar
        :key="photo"
        :src="photo"
        alt=""
        :text="initials"
        class="size-10 shrink-0 bg-[var(--soft)] text-[var(--blue)] ring-2 ring-[var(--surface)] shadow-sm"
        :ui="{ image: 'object-cover', fallback: 'text-xs font-bold' }"
        @error="onPhotoError"
      />
      <span class="hidden min-w-0 text-left sm:grid"><strong class="max-w-[min(150px,35vw)] truncate text-xs font-semibold text-[var(--ink)]">{{ name }}</strong><small class="mt-0.5 text-[11px] text-[var(--muted)]">Minha conta</small></span>
      <UIcon name="i-lucide-chevron-down" class="hidden size-4 text-[var(--muted)] sm:block" aria-hidden="true" />
    </UButton>
  </UDropdownMenu>
</template>
