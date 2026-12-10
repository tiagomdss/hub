<script setup lang="ts">
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
const props=defineProps<{account:string;subject:string;text:string;disabled:boolean}>()
const emit=defineEmits<{apply:[value:{subject:string;text:string}]}>()
import type {MessageTemplate as Template} from '~~/shared/account-settings'
const accountSettings=useAccountSettings(),items=computed(()=>accountSettings.settings.value.templates),selected=ref(''),name=ref(''),notice=ref(''),saving=ref(false)


async function persist(next:Template[]){if(saving.value)return false;saving.value=true;try{const saved=await accountSettings.update({templates:next});if(!saved)notice.value=accountSettings.notice.value;return saved}finally{saving.value=false}}
async function save(){if(props.disabled||!name.value.trim()||!props.text.trim())return;if(items.value.length>=20){notice.value='Limite de 20 modelos. Remova um antes de criar outro.';return}if(props.text.length>50000){notice.value='Use até 50 mil caracteres por modelo.';return}if(await persist([...items.value,{id:crypto.randomUUID(),name:name.value.trim().slice(0,80),subject:props.subject,text:props.text}])){name.value='';notice.value='Modelo salvo no banco para sua conta.'}}
function apply(){const item=items.value.find(item=>item.id===selected.value);if(item&&!props.disabled){emit('apply',item);notice.value='Modelo inserido no início da mensagem.'}}
async function remove(){if(props.disabled||!selected.value||!await confirmDialog('Remover este modelo da sua conta? Esta ação não remove e-mails.'))return;if(await persist(items.value.filter(item=>item.id!==selected.value))){selected.value='';notice.value='Modelo removido.'}}
useHubFeedback(notice)
</script>
<template>
  <details class="compose-templates shrink-0 border-b border-[var(--line)] py-3 text-xs text-[var(--muted)]">
    <summary class="cursor-pointer py-2 font-semibold text-[var(--ink)]">Modelos de mensagem</summary>
    <p class="my-2 text-xs leading-relaxed">Salvos no banco por conta e disponíveis em outros dispositivos. Salva assunto e texto simples, incluindo citações; não inclui anexos, imagens ou formatação.</p>
    <div class="my-3 flex flex-wrap items-center gap-2">
      <USelect v-model="selected" :items="items.map(item=>({label:item.name,value:item.id}))" placeholder="Escolha um modelo" :disabled="disabled||saving" aria-label="Modelo de mensagem" class="min-w-0 grow basis-full sm:basis-48" />
      <UButton type="button" icon="i-lucide-text-cursor-input" :disabled="disabled||saving||!selected" @click="apply">Inserir</UButton>
      <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-trash-2" :disabled="disabled||saving||!selected" @click="remove">Remover</UButton>
    </div>
    <div class="my-3 flex flex-wrap items-center gap-2">
      <UInput v-model="name" :disabled="disabled||saving" maxlength="80" placeholder="Nome do novo modelo" aria-label="Nome do modelo" class="min-w-0 grow basis-full sm:basis-48" />
      <UButton type="button" variant="soft" icon="i-lucide-save" :loading="saving" :disabled="disabled||saving||!name.trim()||!text.trim()" @click="save">Salvar texto atual</UButton>
    </div>
    <p v-if="notice" role="status" class="my-2 text-xs leading-relaxed">{{notice}}</p>
  </details>
</template>
