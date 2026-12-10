<script setup lang="ts">
const { theme, setTheme } = useHubTheme()
const { preferences, update } = useHubAccessibility()
const palettes = [
  { id: 'standard', name: 'Padrão', text: 'Cores originais do Hub.', colors: ['#3978ce', '#238278', '#b5732f', '#647890'] },
  { id: 'protanopia', name: 'Protanopia', text: 'Alternativa à distinção de vermelho.', colors: ['#8a6815', '#0072b2', '#b35100', '#786b9c'] },
  { id: 'deuteranopia', name: 'Deuteranopia', text: 'Alternativa à distinção de verde.', colors: ['#8a6815', '#0072b2', '#b35100', '#786b9c'] },
  { id: 'tritanopia', name: 'Tritanopia', text: 'Alternativa à distinção de azul.', colors: ['#b44c66', '#087f70', '#926100', '#647890'] }
] as const
const accessOptions = [
  { key: 'contrast', icon: 'i-lucide-contrast', name: 'Maior contraste', text: 'Reforça textos secundários e bordas.' },
  { key: 'largeText', icon: 'i-lucide-a-large-small', name: 'Interface ampliada', text: 'Aumenta textos e controles em 15%.' },
  { key: 'reducedMotion', icon: 'i-lucide-pause', name: 'Reduzir movimento', text: 'Desativa animações e transições do Hub.' },
  { key: 'underlineLinks', icon: 'i-lucide-underline', name: 'Sublinhar links', text: 'Facilita reconhecer links na interface.' }
] as const
const options = [
  { id: 'light', icon: 'i-lucide-sun', name: 'Claro', text: 'Leve, iluminado e com contrastes suaves.' },
  { id: 'dark', icon: 'i-lucide-moon', name: 'Escuro', text: 'Um ambiente mais tranquilo para trabalhar.' },
  { id: 'system', icon: 'i-lucide-monitor', name: 'Automático', text: 'Acompanha o tema do seu navegador.' }
] as const
const cardClass = 'flex! w-full flex-col items-start! justify-start! gap-0! whitespace-normal rounded-2xl border! border-(--line)! bg-(--surface)! p-4! text-left! text-(--ink)! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--blue) motion-safe:transition-[border-color,box-shadow,transform] motion-safe:duration-200 [&[aria-pressed=true]]:border-(--blue)! [&[aria-pressed=true]]:bg-(--soft)! [&[aria-pressed=true]]:shadow-[0_0_0_2px_var(--soft)]'
const headingClass = 'mb-2 flex w-full items-center justify-between text-[13px] font-bold'
const descriptionClass = 'text-[11px] leading-relaxed text-(--muted)'
</script>

<template>
  <section aria-label="Tema do Hub">
    <p class="mb-6 text-xs leading-loose text-(--muted)">Um visual para o seu jeito de trabalhar. A escolha vale para todos os aplicativos do Hub neste navegador.</p>
    <div class="grid grid-cols-1 gap-3.5 min-[651px]:grid-cols-3" role="group" aria-label="Escolha de tema">
      <UButton v-for="option in options" :key="option.id" type="button" color="neutral" variant="ghost" :class="cardClass" :aria-pressed="theme === option.id" @click="setTheme(option.id)">
        <span class="mb-4 flex h-16 w-full overflow-hidden rounded-lg border min-[651px]:h-21" :class="option.id === 'dark' ? 'border-[#354054] bg-[#19212d]' : option.id === 'system' ? 'border-[#d8e0eb] bg-linear-to-r from-[#f5f7fa] from-50% to-[#19212d] to-50%' : 'border-[#d8e0eb] bg-[#f5f7fa]'" aria-hidden="true">
          <span class="w-1/5 border-r" :class="option.id === 'dark' ? 'border-[#354054] bg-[#101720]' : option.id === 'system' ? 'border-[#d8e0eb] bg-[#62748d]' : 'border-[#d8e0eb] bg-[#e8edf5]'" />
          <span class="grid flex-1 content-start gap-2 px-2.5 py-4">
            <span class="h-1.5 w-1/2 rounded bg-[#80a6e9]" />
            <span v-for="line in 2" :key="line" class="h-1.5 rounded" :class="option.id === 'dark' ? 'bg-[#354054]' : 'bg-[#d2def0]'" />
          </span>
        </span>
        <UIcon :name="option.icon" class="mb-3 size-5.5" aria-hidden="true" />
        <span :class="headingClass">{{ option.name }}<UIcon v-if="theme === option.id" name="i-lucide-check" class="size-4 text-(--blue)" aria-hidden="true" /></span>
        <span :class="descriptionClass">{{ option.text }}</span>
      </UButton>
    </div>
    <div class="flex items-center gap-2 py-5 text-[11px] text-(--muted)" role="status">
      <UIcon name="i-lucide-check" class="size-4 shrink-0" aria-hidden="true" /> Sua escolha é aplicada e salva automaticamente.
    </div>
    <section class="border-t border-(--line) py-5" aria-labelledby="accessibility-title">
      <h3 id="accessibility-title" class="mb-4 text-base font-semibold">Acessibilidade</h3>
      <h4 class="mb-3 mt-6 text-xs font-semibold text-(--muted)">Paleta de cores</h4>
      <div class="grid grid-cols-1 gap-3.5 min-[651px]:grid-cols-2" role="group" aria-label="Paleta para daltonismo">
        <UButton v-for="palette in palettes" :key="palette.id" type="button" color="neutral" variant="ghost" :class="cardClass" :aria-pressed="preferences.colors === palette.id" @click="update({ colors: palette.id })">
          <span class="flex w-full gap-2 pb-5 pt-3.5" aria-hidden="true">
            <span v-for="(color, index) in palette.colors" :key="index" class="grid h-7 flex-1 place-items-center rounded text-[10px] font-bold text-white" :style="{ backgroundColor: color }">{{ index + 1 }}</span>
          </span>
          <span :class="headingClass">{{ palette.name }}<UIcon v-if="preferences.colors === palette.id" name="i-lucide-check" class="size-4 text-(--blue)" aria-hidden="true" /></span>
          <span :class="descriptionClass">{{ palette.text }}</span>
        </UButton>
      </div>
      <p class="mt-4 text-[11px] leading-relaxed text-(--muted)">Adapta as cores das etiquetas do calendário, mantendo os nomes dos tipos. Não é um filtro sobre imagens ou e-mails recebidos.</p>
      <h4 class="mb-3 mt-6 text-xs font-semibold text-(--muted)">Leitura e interação</h4>
      <div class="grid grid-cols-1 gap-3.5 min-[651px]:grid-cols-2" role="group" aria-label="Recursos de acessibilidade">
        <UButton v-for="option in accessOptions" :key="option.key" type="button" color="neutral" variant="ghost" :class="cardClass" :aria-pressed="preferences[option.key]" @click="update({ [option.key]: !preferences[option.key] })">
          <UIcon :name="option.icon" class="mb-3 size-5.5" aria-hidden="true" />
          <span :class="headingClass">{{ option.name }}<UIcon v-if="preferences[option.key]" name="i-lucide-check" class="size-4 text-(--blue)" aria-hidden="true" /></span>
          <span :class="descriptionClass">{{ option.text }}</span>
          <span class="mt-4 text-[10px]" :class="preferences[option.key] ? 'text-(--blue)' : 'text-(--muted)'">{{ preferences[option.key] ? 'Ativado' : 'Desativado' }}</span>
        </UButton>
      </div>
    </section>
    <p class="mb-6 text-xs leading-loose text-(--muted)">Preferências específicas de leitura e densidade ficam em Correio.</p>
  </section>
</template>
