<script setup lang="ts">
import type { MessageTemplate } from '~~/shared/account-settings'

const props = defineProps<{ account: string; subject: string; text: string; disabled: boolean }>()
const emit = defineEmits<{ apply: [value: { subject: string; text: string }] }>()
const accountSettings = useAccountSettings()
const items = computed(() => accountSettings.settings.value.templates)
const managerOpen = ref(false), name = ref(''), saving = ref(false), feedback = ref(''), error = ref('')
const pendingRemoval = ref<MessageTemplate | null>(null)
const trigger = ref<{ $el: HTMLButtonElement } | null>(null)
const disabledActions = computed(() => props.disabled || saving.value)
const menu = computed(() => [
  items.value.length
    ? items.value.map(item => ({ label: item.name, icon: 'i-lucide-file-text', onSelect: () => apply(item) }))
    : [{ label: 'Nenhum modelo salvo', disabled: true }],
  [{ label: 'Gerenciar modelos', icon: 'i-lucide-settings-2', onSelect: () => { managerOpen.value = true } }],
])

function apply(item: MessageTemplate) {
  if (disabledActions.value) return
  emit('apply', item)
  feedback.value = 'Modelo inserido no início da mensagem.'
}
function closeManager() {
  if (saving.value) return
  managerOpen.value = false
  name.value = ''; error.value = ''; pendingRemoval.value = null
}
function restoreFocus(event: Event) {
  event.preventDefault()
  void nextTick(() => trigger.value?.$el?.focus())
}
async function persist(next: MessageTemplate[]) {
  if (disabledActions.value) return false
  saving.value = true; error.value = ''
  try {
    const saved = await accountSettings.update({ templates: next })
    if (!saved) error.value = accountSettings.notice.value || 'Não foi possível salvar a alteração.'
    return saved
  } finally { saving.value = false }
}
async function save() {
  if (disabledActions.value || pendingRemoval.value || !name.value.trim() || !props.text.trim()) return
  if (items.value.length >= 20) { error.value = 'Limite de 20 modelos. Remova um antes de criar outro.'; return }
  if (props.text.length > 50000) { error.value = 'Use até 50 mil caracteres por modelo.'; return }
  if (await persist([...items.value, { id: crypto.randomUUID(), name: name.value.trim().slice(0, 80), subject: props.subject, text: props.text }])) {
    name.value = ''; feedback.value = 'Modelo salvo para esta conta.'
  }
}
async function remove() {
  const item = pendingRemoval.value
  if (!item || disabledActions.value) return
  if (await persist(items.value.filter(entry => entry.id !== item.id))) {
    pendingRemoval.value = null; feedback.value = 'Modelo removido.'
  }
}
useHubFeedback(feedback)
</script>

<template>
  <UDropdownMenu :items="menu" :disabled="disabledActions" :content="{ side: 'top', align: 'start' }"
    :ui="{ content: 'z-[200] w-60 max-w-[calc(100vw-2rem)]', viewport: 'max-h-[min(20rem,50dvh)] overflow-y-auto', item: 'min-h-11', itemLabel: 'truncate' }">
    <UButton ref="trigger" type="button" color="neutral" variant="ghost" icon="i-lucide-files" class="min-h-11! min-w-11! justify-center gap-1.5!"
      aria-label="Inserir modelo" title="Inserir modelo" :disabled="disabledActions">
      <span class="hidden @min-[540px]:inline">Inserir modelo</span>
    </UButton>
  </UDropdownMenu>
  <UModal :open="managerOpen" title="Gerenciar modelos" description="Os modelos ficam disponíveis nos seus dispositivos, apenas nesta conta."
    :dismissible="!saving" :close="{ disabled: saving }" :content="{ onCloseAutoFocus: restoreFocus }"
    :ui="{ overlay: 'z-[210]', content: 'z-[210] max-w-md', body: 'space-y-5' }"
    @update:open="open => { if (!open) closeManager() }">
    <template #body>
      <section aria-label="Criar modelo" class="space-y-2">
        <label class="block space-y-2 text-sm font-semibold">Salvar mensagem atual como modelo
          <UInput v-model="name" class="w-full" :disabled="disabledActions" maxlength="80" placeholder="Nome do novo modelo"
            aria-label="Nome do modelo" @keydown.enter.prevent="save" />
        </label>
        <p class="text-xs leading-relaxed text-(--muted)">Inclui o assunto e o texto simples da mensagem, inclusive citações. Não inclui anexos, imagens ou formatação.</p>
        <UButton type="button" variant="soft" icon="i-lucide-save" class="min-h-11" :loading="saving && !pendingRemoval"
          :disabled="disabledActions || !name.trim() || !text.trim() || !!pendingRemoval" @click="save">Salvar modelo</UButton>
      </section>
      <section aria-label="Modelos salvos" class="border-t border-(--line) pt-4">
        <h3 class="mb-2 text-sm font-semibold">Modelos salvos ({{ items.length }}/20)</h3>
        <p v-if="!items.length" class="text-sm text-(--muted)">Nenhum modelo salvo.</p>
        <ul v-else class="divide-y divide-(--line)">
          <li v-for="item in items" :key="item.id" class="py-1">
            <div class="flex items-center justify-between gap-2">
              <span class="min-w-0 truncate text-sm" :title="item.name">{{ item.name }}</span>
              <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-trash-2" class="size-11 shrink-0 justify-center"
                :aria-label="'Remover modelo: ' + item.name" :title="'Remover ' + item.name" :disabled="disabledActions" @click="pendingRemoval = item; error = ''" />
            </div>
            <div v-if="pendingRemoval?.id === item.id" class="mb-2 space-y-2 rounded-lg bg-(--soft) p-3">
              <p class="text-xs">Remover este modelo da sua conta? Seus e-mails não serão alterados.</p>
              <div class="flex gap-2">
                <UButton type="button" color="neutral" variant="ghost" class="min-h-11" :disabled="saving" @click="pendingRemoval = null">Cancelar</UButton>
                <UButton type="button" color="error" variant="soft" class="min-h-11" :disabled="disabledActions" :loading="saving" @click="remove">Remover modelo</UButton>
              </div>
            </div>
          </li>
        </ul>
      </section>
      <p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
    </template>
  </UModal>
</template>
