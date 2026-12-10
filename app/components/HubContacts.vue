<script setup lang="ts">
const group=ref<'email'|'ldap'>('email')
const directoryAllowed=ref(false)
onMounted(async()=>{try{directoryAllowed.value=(await $fetch<{allowed:boolean}>('/api/directory/access',{retry:0,timeout:10000})).allowed}catch{directoryAllowed.value=false}})
</script>
<template>
  <main class="hub-contacts min-w-0 animate-hub-content-arrive p-3 motion-reduce:animate-none" aria-label="Contatos do Hub">
    <nav class="contacts-groups mb-4 grid grid-cols-1 gap-3 min-[761px]:grid-cols-2" aria-label="Grupos de contatos">
      <UButton v-if="directoryAllowed" color="neutral" variant="outline" class="min-w-0 min-h-16 !justify-start gap-3 p-4 text-left" :class="group==='ldap'?'bg-[var(--soft)] ring-[var(--blue)]':'bg-[var(--surface)]'" :aria-pressed="group==='ldap'" @click="group='ldap'">
        <UIcon name="i-lucide-building-2" class="size-6 shrink-0 text-[var(--blue)]" />
        <span class="grid min-w-0 gap-2 whitespace-normal"><strong class="text-sm">Contatos do ID NTL</strong><small class="text-xs text-[var(--muted)]">Diretório da empresa · somente leitura</small></span>
        <UBadge color="neutral" variant="subtle" class="ml-auto shrink-0">Não editável</UBadge>
      </UButton>
      <UButton color="neutral" variant="outline" class="min-w-0 min-h-16 !justify-start gap-3 p-4 text-left" :class="group==='email'?'bg-[var(--soft)] ring-[var(--blue)]':'bg-[var(--surface)]'" :aria-pressed="group==='email'" @click="group='email'">
        <UIcon name="i-lucide-mail" class="size-6 shrink-0 text-[var(--blue)]" />
        <span class="grid min-w-0 gap-2 whitespace-normal"><strong class="text-sm">Contatos de e-mail</strong><small class="text-xs text-[var(--muted)]">Sua agenda pessoal · criação e edição</small></span>
        <UBadge color="neutral" variant="subtle" class="ml-auto shrink-0">Editável</UBadge>
      </UButton>
    </nav>
    <KeepAlive><MailAddressBook :key="group" :group="group==='ldap'?'id':'email'" embedded /></KeepAlive>
  </main>
</template>
