<script setup lang="ts">
const emit = defineEmits<{busy:[value:boolean]}>()
const {confirm} = useHubDialog()
const motionAllowed = useHubMotion()
const tabs = [
  {value:'trusted',label:'Confiáveis',icon:'i-lucide-image',title:'Imagens de confiança',description:'Gerencie endereços e domínios que podem exibir imagens externas automaticamente no Carbonio. O Hub mantém sua preferência de privacidade.'},
  {value:'allowed',label:'Permitidos',icon:'i-lucide-shield-check',title:'Remetentes permitidos',description:'Mensagens desses endereços passam pela lista de permissão do antispam do Carbonio.'},
  {value:'blocked',label:'Bloqueados',icon:'i-lucide-ban',title:'Remetentes bloqueados',description:'Novas mensagens desses endereços são encaminhadas ao spam pelo Carbonio.'}
] as const
type Kind = typeof tabs[number]['value']
type Lists = Record<Kind,string[]>
const kind = ref<Kind>('trusted')
const lists = ref<Lists>()
const input = ref('')
const busy = ref(false), uncertain = ref(false), error = ref(''), notice = ref('')
const tab = computed(() => tabs.find(item => item.value === kind.value) ?? tabs[0])
const entries = computed(() => lists.value?.[kind.value] ?? [])
const full = computed(() => kind.value !== 'trusted' && entries.value.length >= 100)
watch(kind, () => {input.value = ''; notice.value = ''})
const saving = ref(false)
watch(saving, value => emit('busy',value))
async function refresh() {
  if (busy.value) return
  busy.value = true; error.value = ''
  try { lists.value = await $fetch<Lists>('/api/mail/senders'); uncertain.value = false }
  catch { error.value = 'Não foi possível consultar as listas do Carbonio.'; uncertain.value = true }
  finally { busy.value = false }
}
async function change(action:'add'|'remove', value:string) {
  value = value.trim()
  if (!value || busy.value || uncertain.value || !lists.value) return
  const target = kind.value
  const verb = action === 'add' ? 'Adicionar' : 'Remover'
  if (!await confirm(`${verb} ${value} na lista de remetentes ${tab.value.label.toLowerCase()}?`, {title:`${verb} remetente`,confirmLabel:verb})) return
  saving.value = true; busy.value = true; error.value = ''; notice.value = ''
  try {
    lists.value = await $fetch<Lists>('/api/mail/senders',{method:'POST',retry:0,timeout:35000,body:{kind:target,action,value,confirmed:true}})
    if (action === 'add') input.value = ''
    notice.value = 'Lista atualizada no Carbonio.'
  } catch (err:any) {
    uncertain.value = ![400,409].includes(err?.statusCode ?? err?.status)
    error.value = err?.data?.statusMessage || 'Não foi possível confirmar a alteração. Atualize antes de tentar novamente.'
  } finally { busy.value = false; saving.value = false }
}
onMounted(refresh)
</script>

<template>
  <section class="min-w-0 rounded-xl border border-(--line) bg-(--surface)" aria-label="Listas de remetentes">
    <header class="flex items-start justify-between gap-3 border-b border-(--line) bg-(--soft) px-4 py-4 sm:px-5">
      <div class="min-w-0">
        <p class="text-[11px] font-semibold tracking-widest text-(--muted) uppercase">Correio / Proteção</p>
        <h3 class="mt-1 font-semibold">Listas de remetentes</h3>
      </div>
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-refresh-cw" class="min-h-11 min-w-11 justify-center" aria-label="Atualizar listas" :loading="busy" @click="refresh" />
    </header>
    <div class="min-w-0 space-y-4 p-4 sm:p-5">
      <UTabs v-model="kind" :items="[...tabs]" :content="false" color="neutral" :disabled="busy" :ui="{list:'grid w-full grid-cols-3 gap-1 bg-(--surface) p-1',indicator:'hidden',trigger:['min-h-11 min-w-0 justify-center gap-1 px-1 text-[11px] sm:px-3 sm:text-sm data-[state=active]:bg-(--soft)! data-[state=active]:text-(--blue)! data-[state=active]:ring-2! data-[state=active]:ring-inset! data-[state=active]:ring-(--blue)! data-[state=active]:font-bold',motionAllowed?'transition-[background-color,color,box-shadow] duration-150':'transition-none!'],leadingIcon:'hidden sm:block'}" aria-label="Tipo de lista">
        <template #trailing="{item}">
          <UIcon v-if="item.value === kind" name="i-lucide-check" class="size-3.5 shrink-0" aria-hidden="true" />
        </template>
      </UTabs>
      <div :key="kind" class="flex items-start justify-between gap-3 rounded-lg border-l-2 border-(--blue) bg-(--soft) px-3 py-3 sm:px-4" :class="{'animate-settings-arrive':motionAllowed}">
        <div class="min-w-0">
          <p class="mb-1 text-[10px] font-bold tracking-widest text-(--blue) uppercase">Lista selecionada</p>
          <h4 class="text-sm font-semibold">{{ tab.title }}</h4>
          <p class="mt-1 text-xs leading-relaxed text-(--muted)">{{ tab.description }}</p>
        </div>
        <UBadge v-if="lists" variant="soft" color="neutral" class="shrink-0">{{ entries.length }}{{ kind === 'trusted' ? '' : ' / 100' }}</UBadge>
      </div>
      <UAlert v-if="error" color="error" variant="soft" :description="error" role="alert" />
      <p v-if="notice" class="text-xs text-(--muted)" role="status">{{ notice }}</p>
      <p v-if="busy && !lists" class="text-xs text-(--muted)" role="status">Consultando o Carbonio...</p>
      <template v-if="lists">
        <form class="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" @submit.prevent="change('add',input)">
          <UFormField :label="kind === 'trusted' ? 'E-mail ou domínio' : 'Endereço de e-mail'">
            <UInput v-model="input" class="w-full" :ui="{base:'min-h-11 text-base sm:text-sm'}" :placeholder="kind === 'trusted' ? 'exemplo.com.br' : 'nome@exemplo.com.br'" :maxlength="256" :disabled="busy || uncertain || full" />
          </UFormField>
          <UButton type="submit" icon="i-lucide-plus" class="min-h-11 justify-center" :disabled="busy || uncertain || full || !input.trim()">Adicionar</UButton>
        </form>
        <ul v-if="entries.length" class="max-h-56 divide-y divide-(--line) overflow-y-auto rounded-lg border border-(--line)">
          <li v-for="entry in entries" :key="entry" class="flex min-w-0 items-center justify-between gap-2 py-1 pr-1 pl-3">
            <span class="text-sm [overflow-wrap:anywhere]">{{ entry }}</span>
            <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-x" class="min-h-11 min-w-11 shrink-0 justify-center" :aria-label="'Remover ' + entry" :disabled="busy || uncertain" @click="change('remove',entry)" />
          </li>
        </ul>
        <p v-else class="rounded-lg border border-dashed border-(--line) px-3 py-4 text-center text-xs text-(--muted)">Nenhum remetente em {{ tab.label.toLowerCase() }}.</p>
      </template>
    </div>
  </section>
</template>
