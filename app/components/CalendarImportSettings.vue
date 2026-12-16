<script setup lang="ts">
import {calendarImportSizeLabel,maxCalendarImportBytes} from '~~/shared/calendar-import-limits'

const emit = defineEmits<{busy:[value:boolean];imported:[]}>()
const {confirm} = useHubDialog()
type Preview = {digest:string;summary:{events:number;series:number;recurring:number;guests:number;alarms:number}}
const preview = ref<Preview>()
const contents = ref(''), name = ref(''), fileName = ref('')
const busy = ref(false), error = ref(''), notice = ref('')
const selectedFile = ref<File | null>(null)
async function selectFile(file:File | null | undefined) {
  if (busy.value) return
  preview.value = undefined; contents.value = ''; error.value = ''; notice.value = ''
  if (!file) return
  if (!/\.ics$/i.test(file.name) || file.size > maxCalendarImportBytes) {
    error.value = `Selecione um arquivo .ics de até ${calendarImportSizeLabel}.`
    return
  }
  busy.value = true
  try {
    const ics = await file.text()
    preview.value = await $fetch<Preview>('/api/calendar/import',{method:'POST',retry:0,timeout:60_000,body:{action:'preview',ics}})
    contents.value = ics
    fileName.value = file.name
    name.value = file.name.replace(/\.ics$/i,'').replace(/[/\\:]/g,'-').slice(0,80)
  } catch(e:any) {error.value = e.data?.statusMessage || 'Não foi possível ler o calendário.'}
  finally {busy.value = false}
}
async function importCalendar() {
  if (!preview.value || !name.value.trim() || busy.value) return
  const target = name.value.trim()
  if (!await confirm(`Criar o calendário “${target}” com os eventos deste arquivo? O calendário original não será alterado.`,{title:'Importar calendário',confirmLabel:'Importar'})) return
  busy.value = true; emit('busy',true); error.value = ''; notice.value = ''
  try {
    const result = await $fetch<{name:string;count:number;partial:boolean}>('/api/calendar/import',{
      method:'POST',retry:0,timeout:90_000,body:{action:'import',ics:contents.value,digest:preview.value.digest,name:target,confirmed:true}
    })
    notice.value = result.partial
      ? `Importação parcial: ${result.count} registros confirmados em “${result.name}”. Confira a agenda antes de tentar novamente.`
      : `Calendário “${result.name}” importado. ${result.count} registros confirmados.`
    emit('imported')
  } catch(e:any) {
    error.value = e.data?.statusMessage || 'Resultado não confirmado. Confira o Calendário antes de repetir.'
    if (e.statusCode >= 500 || !e.statusCode) emit('imported')
  } finally {
    preview.value = undefined; contents.value = ''; selectedFile.value = null; busy.value = false; emit('busy',false)
  }
}
</script>

<template>
  <section class="my-6 min-w-0 space-y-4 rounded-xl border border-(--line) bg-(--bg) p-4 sm:p-5" aria-labelledby="calendar-import-title">
    <div class="flex items-start gap-3">
      <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-(--soft) text-(--blue)" aria-hidden="true"><UIcon name="i-lucide-calendar-plus" class="size-5" /></span>
      <div class="min-w-0">
        <h4 id="calendar-import-title" class="m-0 text-sm font-semibold">Importar calendário</h4>
        <p class="mt-1 text-xs leading-relaxed text-(--muted)">Importe os eventos de um arquivo .ics para um novo calendário. A cópia não fica sincronizada com a agenda original.</p>
      </div>
    </div>
    <UFileUpload
      v-model="selectedFile"
      accept=".ics,text/calendar"
      icon="i-lucide-upload"
      label="Arraste seu calendário para cá"
      :description="`Clique para escolher ou solte um arquivo .ics de até ${calendarImportSizeLabel}.`"
      :preview="false"
      :disabled="busy"
      class="w-full"
      :ui="{base:'min-h-32 rounded-xl border-dashed bg-(--surface) px-4 py-5',label:'text-sm font-semibold',description:'text-xs text-(--muted)'}"
      @update:model-value="selectFile"
    />
    <form v-if="preview" class="min-w-0 space-y-3" @submit.prevent="importCalendar">
      <div class="rounded-lg border border-(--line) bg-(--surface) p-3 text-sm">
        <p class="font-semibold [overflow-wrap:anywhere]">{{ fileName }}</p>
        <p class="text-xs text-(--muted)">{{ preview.summary.series }} compromissos · {{ preview.summary.recurring }} séries recorrentes · {{ preview.summary.events }} registros no arquivo</p>
        <p class="mt-2 text-xs text-(--muted)">Cópias pessoais, sem convidados, anexos, alarmes antigos ou compartilhamentos.</p>
      </div>
      <UFormField label="Nome do novo calendário" required>
        <UInput v-model="name" class="w-full" :maxlength="80" :disabled="busy" required />
      </UFormField>
      <UButton type="submit" class="min-h-11" :loading="busy" :disabled="busy || !name.trim()">Importar calendário</UButton>
    </form>
    <p v-if="busy" role="status" class="text-xs text-(--muted)">Processando calendário…</p>
    <UAlert v-if="error" role="alert" color="error" variant="soft" :description="error" />
    <UAlert v-if="notice" role="status" color="neutral" variant="soft" :description="notice" />
  </section>
</template>
