<script setup lang="ts">
import {teamsInvitation} from '~~/shared/teams-invitation'
const props=defineProps<{text:string}>()
const meeting=computed(()=>teamsInvitation(props.text))
</script>
<template>
  <div v-if="meeting" class="my-4 grid min-w-0 gap-4">
    <p v-if="meeting.intro" class="m-0 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">{{meeting.intro}}</p>
    <section class="rounded-2xl border border-[var(--line)] bg-[var(--soft)] p-4" aria-label="Reunião do Microsoft Teams">
      <div class="mb-4 flex items-center gap-3"><UIcon name="i-lucide-video" class="size-6 shrink-0 text-[var(--blue)]" /><div><strong class="block text-sm text-[var(--ink)]">Microsoft Teams</strong><span class="text-xs text-[var(--muted)]">Participe da reunião online</span></div></div>
      <UButton :to="meeting.join" target="_blank" rel="noopener noreferrer" trailing-icon="i-lucide-external-link" block>Entrar na reunião</UButton>
      <dl v-if="meeting.id||meeting.passcode" class="mb-0 mt-4 grid min-w-0 gap-3 text-sm">
        <div v-if="meeting.id"><dt class="mb-1 text-xs text-[var(--muted)]">ID da reunião</dt><dd class="m-0 select-text break-words font-semibold text-[var(--ink)]">{{meeting.id}}</dd></div>
        <div v-if="meeting.passcode"><dt class="mb-1 text-xs text-[var(--muted)]">Senha</dt><dd class="m-0 select-text break-words font-semibold text-[var(--ink)]">{{meeting.passcode}}</dd></div>
      </dl>
    </section>
    <details class="text-xs text-[var(--muted)]"><summary class="cursor-pointer py-2">Telefone, ajuda e convite original</summary><MailReadingText :text="text" /></details>
  </div>
  <MailReadingText v-else :text="text" />
</template>
