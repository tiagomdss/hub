<script setup lang="ts">
import { readingTokens, readingField } from '~~/shared/mail-reading'
const props = defineProps<{ text: string; visual?: boolean }>()
const paragraphs = computed(() => props.text.split(/\n[\t ]*\n/).filter(Boolean).map(text => ({ text, field: readingField(text) })))
const linkClass = 'text-(--blue)! underline! decoration-[color-mix(in_srgb,var(--blue)_35%,transparent)] underline-offset-[3px] hover:decoration-current focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-(--blue)'
</script>

<template>
  <div class="reading-text min-w-0">
    <template v-for="(paragraph, index) in paragraphs" :key="index">
      <div v-if="paragraph.field && visual" class="reading-field grid grid-cols-1 gap-[5px] border-b border-(--line) bg-[color-mix(in_srgb,var(--soft)_35%,var(--surface))] px-[15px] py-3 last:rounded-b-[10px] last:border-b-0 min-[501px]:grid-cols-[112px_minmax(0,1fr)] min-[501px]:gap-[18px]">
        <span class="field-label text-[11px] font-medium text-(--muted)">{{ paragraph.field.label }}</span>
        <span class="field-value min-w-0 text-[13px] leading-[1.6] font-medium [overflow-wrap:anywhere]">
          <template v-for="(token, part) in readingTokens(paragraph.field.value)" :key="part">
            <a v-if="token.href" :class="linkClass" :href="token.href" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">{{ token.text }}</a>
            <template v-else>{{ token.text }}</template>
          </template>
        </span>
      </div>
      <p
        v-else
        class="m-0! mb-[1.15em]! whitespace-pre-wrap! leading-[1.8]! [overflow-wrap:anywhere] last:mb-0!"
        :class="[
          index === 0 ? 'text-base! leading-[1.7]! font-medium' : '',
          /^-{2,}Convite original-{2,}$/i.test(paragraph.text.trim()) ? 'reading-divider mt-5! border-t border-(--line) pt-[22px] text-[10px]! font-semibold! tracking-[1px] text-(--muted)!' : '',
        ]"
      >
        <template v-for="(token, part) in readingTokens(paragraph.text)" :key="part">
          <a v-if="token.href" :class="linkClass" :href="token.href" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">{{ token.text }}</a>
          <template v-else>{{ token.text }}</template>
        </template>
      </p>
    </template>
  </div>
</template>
