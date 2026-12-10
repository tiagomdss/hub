<script setup lang="ts">
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
const props=defineProps<{kind:'vacation'|'rules'}>(),emit=defineEmits<{busy:[value:boolean]}>()
const busy=ref(false),uncertain=ref(false),error=ref(''),notice=ref(''),version=ref('')
const enabled=ref(false),message=ref(''),start=ref(''),end=ref('')
const rules=ref<{name:string;active:boolean;managed:boolean}[]>([]),folders=ref<{id:string;name:string;ancestors:string[]}[]>([]),name=ref(''),field=ref('from'),value=ref(''),folder=ref('')
const saving=ref(false)
watch(saving,value=>emit('busy',value))
const localDate=(value:string)=>{if(!value)return '';const date=new Date(value);return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)}
async function refresh(){busy.value=true;error.value='';try{if(props.kind==='vacation'){const data=await $fetch<{enabled:boolean;message:string;start:string;end:string;version:string}>('/api/mail/vacation');enabled.value=data.enabled;message.value=data.message;start.value=localDate(data.start);end.value=localDate(data.end);version.value=data.version}else{const data=await $fetch<{rules:typeof rules.value;version:string}>('/api/mail/rules');rules.value=data.rules;version.value=data.version;folders.value=await $fetch<typeof folders.value>('/api/mail/folders')}uncertain.value=false}catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível carregar as configurações.'}finally{busy.value=false}}
async function save(action:'vacation'|'create'|'toggle',rule?:typeof rules.value[number]){
  if(busy.value||uncertain.value||!version.value)return
  const confirmation=action==='vacation'?`Salvar resposta automática ${enabled.value?'ativada':'desativada'}? Quando ativada, ela enviará sua mensagem a quem escrever para você no período escolhido.`:action==='create'?`Criar filtro "${name.value}"? Ele organizará novas mensagens automaticamente. Os e-mails existentes não serão processados.`:`${rule?.active?'Desativar':'Ativar'} o filtro "${rule?.name}"?`
  if(!await confirmDialog(confirmation))return
  saving.value=true;busy.value=true;error.value='';notice.value=''
  try{
    const body=action==='vacation'?{enabled:enabled.value,message:message.value,start:start.value?new Date(start.value).toISOString():'',end:end.value?new Date(end.value).toISOString():''}:action==='create'?{action,name:name.value,field:field.value,value:value.value,folder:folder.value}:{action,name:rule?.name,active:!rule?.active}
    await $fetch(action==='vacation'?'/api/mail/vacation':'/api/mail/rules',{method:'POST',retry:0,timeout:30000,body:{...body,version:version.value,confirmed:true}})
    notice.value='Configuração salva.';if(action==='create'){name.value='';value.value=''}await refresh()
  }catch(e:any){error.value=e?.data?.statusMessage||'Resultado não confirmado. Atualize antes de repetir.';uncertain.value=true}
  finally{busy.value=false;saving.value=false}
}
const path=(item:typeof folders.value[number])=>[...item.ancestors.map(id=>folders.value.find(f=>f.id===id)?.name).filter(Boolean),item.name].join(' / ')
onMounted(refresh)
useHubFeedback(notice)
</script>
<template>
  <section class="min-w-0 space-y-4 py-5">
    <div class="flex items-center justify-between gap-3"><h3 class="text-sm">{{kind==='vacation'?'Resposta de férias':'Filtros de mensagens'}}</h3><UButton type="button" color="neutral" variant="outline" class="min-h-11" :disabled="busy" @click="refresh">Atualizar</UButton></div>
    <p v-if="busy" role="status" class="text-xs text-(--muted)">Carregando...</p>
    <UAlert v-if="error" role="alert" color="error" variant="soft" :description="error" />
    <UAlert v-if="notice" role="status" color="success" variant="soft" :description="notice" />
    <form v-if="kind==='vacation'" class="grid min-w-0 gap-4" @submit.prevent="save('vacation')">
      <p class="text-xs leading-[1.8] text-(--muted)">Ative uma resposta automática com início e fim. Os horários abaixo usam o fuso deste computador.</p>
      <UCheckbox v-model="enabled" label="Ativar resposta automática" :disabled="busy||uncertain" />
      <UFormField label="Início" :required="enabled"><UInput v-model="start" type="datetime-local" class="w-full min-w-0" :required="enabled" :disabled="busy||uncertain" /></UFormField>
      <UFormField label="Fim" :required="enabled"><UInput v-model="end" type="datetime-local" class="w-full min-w-0" :required="enabled" :disabled="busy||uncertain" /></UFormField>
      <UFormField label="Mensagem" :required="enabled"><UTextarea v-model="message" class="w-full" :rows="7" :ui="{base:'resize-y leading-[1.8]'}" :required="enabled" :maxlength="10000" :disabled="busy||uncertain" placeholder="Estou ausente até..." /></UFormField>
      <UButton class="min-h-11 justify-center whitespace-normal" :disabled="busy||uncertain||!version" type="submit">Salvar resposta de férias</UButton>
    </form>
    <template v-else>
      <p class="text-xs leading-[1.8] text-(--muted)">Filtros existentes são preservados. Nesta etapa você pode criar regras de organização e ativar/desativar as criadas pelo Hub.</p>
      <div v-for="rule in rules" :key="rule.name" class="flex items-center justify-between gap-2.5 border-b border-(--line) py-3.5">
        <span class="grid min-w-0 gap-[7px]"><strong class="text-xs [overflow-wrap:anywhere]">{{rule.name}}</strong><small class="text-[10px] text-(--muted)">{{rule.active?'Ativo':'Inativo'}} · {{rule.managed?'Criado no Hub':'Regra existente'}}</small></span>
        <UButton v-if="rule.managed" type="button" color="neutral" variant="outline" class="min-h-11 shrink-0" :disabled="busy||uncertain" @click="save('toggle',rule)">{{rule.active?'Desativar':'Ativar'}}</UButton>
      </div>
      <form class="grid min-w-0 gap-4" @submit.prevent="save('create')">
        <h4 class="mb-0 text-[15px]">Novo filtro</h4>
        <UFormField label="Nome" required><UInput v-model="name" class="w-full" required :maxlength="80" :disabled="busy||uncertain" /></UFormField>
        <UFormField label="Quando"><USelect v-model="field" class="w-full" :ui="{content:'z-[200]'}" :items="[{label:'Remetente contém',value:'from'},{label:'Destinatário contém',value:'to'},{label:'Assunto contém',value:'subject'}]" :disabled="busy||uncertain" /></UFormField>
        <UFormField label="Texto ou endereço" required><UInput v-model="value" class="w-full" required :maxlength="200" :disabled="busy||uncertain" /></UFormField>
        <UFormField label="Mover novas mensagens para" required><USelect v-model="folder" class="w-full" :ui="{content:'z-[200]'}" required placeholder="Escolher pasta" :items="folders.filter(f=>f.id==='2'||Number(f.id)>=256).map(item=>({label:path(item),value:item.id}))" :disabled="busy||uncertain" /></UFormField>
        <p class="text-xs leading-[1.8] text-(--muted)">Novas regras entram após as existentes e param o processamento quando corresponderem. Não excluem nem encaminham mensagens para terceiros.</p>
        <UButton type="submit" class="min-h-11 justify-center" :disabled="busy||uncertain||!version">Criar filtro</UButton>
      </form>
    </template>
  </section>
</template>
