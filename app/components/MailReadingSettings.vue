<script setup lang="ts">
const { preferences, update } = useMailPreferences()
const active = computed(() => preferences.value.plainReading ? 'plain' : preferences.value.visualReading ? 'visual' : 'simplified')
const options = [
  { id: 'visual', name: 'Visual', text: 'Cartões elegantes, hierarquia e detalhes em destaque.' },
  { id: 'simplified', name: 'Simplificado', text: 'Tipografia uniforme e leitura limpa, sem decoração.' },
  { id: 'plain', name: 'Texto simples', text: 'Texto direto, sem tratamento visual adicional.' },
] as const
function select(id: typeof options[number]['id']) {
  update('plainReading', id === 'plain')
  update('visualReading', id === 'visual')
  update('organizedReading', id !== 'plain')
}
</script>

<template>
  <section class="reading-choices my-6 min-w-0 p-0" aria-label="Estilo de leitura">
    <h4 class="m-0! mb-2! text-sm!">Estilo de leitura</h4>
    <p class="m-0! text-xs! leading-relaxed! text-(--muted)!">Escolha como prefere ler. O conteúdo original da mensagem não é alterado.</p>
    <div class="reading-choice-grid mt-4 grid grid-cols-1 gap-3 min-[621px]:grid-cols-3" role="group" aria-label="Escolha do estilo de leitura">
      <UButton
        v-for="option in options"
        :key="option.id"
        type="button"
        color="neutral"
        variant="outline"
        :aria-pressed="active === option.id"
        class="min-h-11 min-w-0! w-full flex-col! items-stretch! justify-start! gap-0! whitespace-normal! rounded-xl! border! bg-(--surface)! p-3! text-left! text-(--ink)! ring-0! transition-[border-color,box-shadow] duration-150 focus-visible:outline-2! focus-visible:outline-offset-4! focus-visible:outline-(--blue)! motion-reduce:transition-none"
        :class="active === option.id ? 'border-(--blue)! shadow-[0_0_0_2px_var(--soft)]!' : 'border-(--line)! hover:border-(--blue)!'"
        @click="select(option.id)"
      >
        <span
          class="style-preview mb-3.5 flex h-25 w-full flex-col overflow-hidden border border-(--line) bg-(--bg) p-4 min-[621px]:h-32"
          :class="{
            'gap-2 rounded-lg border-t-[3px] border-t-(--blue) bg-[linear-gradient(140deg,var(--soft),var(--surface))] shadow-sm': option.id === 'visual',
            'gap-3 rounded-lg': option.id === 'simplified',
            'gap-[5px] rounded-none border-0 font-mono': option.id === 'plain',
          }"
          aria-hidden="true"
        >
          <span v-if="option.id === 'visual'" class="text-[6px] tracking-[1.3px] text-(--blue)">MENSAGEM</span>
          <strong :class="option.id === 'plain' ? 'font-mono text-[10px] font-normal' : 'text-[11px]'">Bom dia, Tiago</strong>
          <span class="block h-[3px] w-[90%] shrink-0 rounded-sm bg-(--line)" />
          <span class="block h-[3px] w-[64%] shrink-0 rounded-sm bg-(--line)" />
          <span v-if="option.id === 'visual'" class="flex items-center gap-2 rounded-[5px] bg-(--soft) p-2">
            <span class="size-3 shrink-0 rounded-[3px] bg-(--blue)" />
            <span class="h-[3px] w-[90%] rounded-sm bg-(--line)" />
          </span>
        </span>
        <span class="flex w-full items-center justify-between gap-1.5 text-xs">
          <strong>{{ option.name }}</strong>
          <UIcon v-if="active === option.id" name="i-lucide-check" class="size-4 shrink-0 text-(--blue)" aria-hidden="true" />
        </span>
        <span class="mt-1.5 text-xs leading-relaxed text-(--muted)">{{ option.text }}</span>
      </UButton>
    </div>
  </section>
</template>
