<script setup lang="ts">
const {confirm:confirmDialog}=useHubDialog()
const emit=defineEmits<{busy:[value:boolean]}>()
const success=ref(false),savedState=ref<{enabled:boolean;addresses:string}|null>(null)
const changed=computed(()=>!!savedState.value&&(enabled.value!==savedState.value.enabled||addresses.value.trim()!==savedState.value.addresses.trim()))
const enabled=ref(false),addresses=ref(''),version=ref(''),busy=ref(false),error=ref(''),notice=ref(''),confirming=ref(false),uncertain=ref(false)
function status(value:boolean){busy.value=value;emit('busy',value)}
function apply(value:{enabled:boolean;addresses:string;version:string}){enabled.value=value.enabled;addresses.value=value.addresses;version.value=value.version;savedState.value={enabled:value.enabled,addresses:value.addresses}}
async function load(){busy.value=true;error.value='';notice.value='';try{apply(await $fetch<{enabled:boolean;addresses:string;version:string}>('/api/mail/forwarding',{retry:0}));uncertain.value=false}catch{error.value='Não foi possível consultar o encaminhamento no servidor.'}finally{busy.value=false}}
async function save(answer:boolean){confirming.value=false;emit('busy',false);if(!answer)return;status(true);error.value='';notice.value='';try{apply(await $fetch<{enabled:boolean;addresses:string;version:string}>('/api/mail/forwarding',{method:'POST',retry:0,timeout:45000,body:{enabled:enabled.value,addresses:addresses.value,version:version.value,confirmed:true}}));notice.value='Encaminhamento confirmado no servidor de correio.'}catch(e:any){uncertain.value=!e.statusCode||e.statusCode>=500||e.statusCode===409;error.value=e.data?.statusMessage||'Não foi possível confirmar. Atualize antes de repetir.'}finally{status(false)}if(!error.value&&notice.value){success.value=true;emit('busy',true)}if(error.value)await confirmDialog(error.value,{title:uncertain.value?'Encaminhamento não confirmado':'Encaminhamento não aplicado',confirmLabel:'Entendi',cancelLabel:'Voltar'})}
onMounted(load)
</script>
<template>
  <section class="max-w-[720px] min-w-0 text-[13px] leading-[1.7]" :inert="confirming||success">
    <header class="mb-6 grid! min-h-0! grid-cols-[42px_minmax(0,1fr)]! items-start! gap-3! border-0! bg-transparent! p-0!">
      <span class="grid size-[42px] shrink-0 place-items-center rounded-xl bg-(--soft) text-(--blue)" aria-hidden="true"><svg viewBox="0 0 24 24" class="size-6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l6 6-6 6M21 12H9a6 6 0 0 0-6 6" /></svg></span>
      <div class="min-w-0"><h3 class="m-0 mb-1.5 text-[17px] tracking-[-0.4px] min-[501px]:text-[19px]">Encaminhamento automático</h3><p class="m-0 text-xs text-(--muted)">Deixe sua equipe acompanhar as novas mensagens durante sua ausência.</p></div>
    </header>
    <div class="flex items-center justify-between gap-3 rounded-xl border border-(--line) p-3.5 min-[501px]:gap-5 min-[501px]:p-[18px]" :class="enabled?'bg-(--soft)':'bg-(--bg)'">
      <div class="grid min-w-0 gap-1"><strong id="forward-toggle-title" class="text-[13px]">Encaminhar novas mensagens</strong><small id="forward-toggle-description" class="text-[11px] leading-[1.6] text-(--muted)">{{busy?'Consultando o servidor…':!version?'Estado ainda não consultado':changed?'Alterações não salvas — clique em Salvar para aplicar.':enabled?'Ativo · salvo no servidor':'Desativado · confirmado no servidor'}}</small></div>
      <USwitch v-model="enabled" aria-labelledby="forward-toggle-title" aria-describedby="forward-toggle-description" class="shrink-0 motion-reduce:transition-none" :disabled="busy||!version||uncertain" />
    </div>
    <UFormField label="Quem vai receber?" description="Até 10 destinatários, separados por vírgula." class="my-6">
      <UTextarea v-model="addresses" class="w-full" :ui="{base:'resize-y leading-[1.7]'}" :disabled="busy||uncertain" :rows="3" :maxlength="2000" placeholder="colega@empresa.com.br, equipe@empresa.com.br" />
    </UFormField>
    <aside class="rounded-xl border border-(--line) bg-(--bg) px-[18px] py-4"><strong class="text-xs">Uma cópia permanece com você</strong><p class="my-[7px] text-xs text-(--muted)">Funciona com o Hub fechado e encaminha somente novas mensagens, incluindo os anexos. Use apenas destinatários autorizados.</p><p class="mt-3 mb-[7px] border-t border-(--line) pt-2.5 text-xs text-(--muted)">Permanece ativo até você desativar, mesmo após o fim das férias.</p></aside>
    <UAlert v-if="error" role="alert" color="error" variant="soft" class="mt-4" :description="error" />
    <UAlert v-if="notice&&!changed" role="status" color="success" variant="soft" class="mt-4" :description="notice" />
    <div class="mt-6 flex flex-wrap justify-end gap-2.5 border-t border-(--line) pt-[18px]">
      <UButton type="button" color="neutral" variant="outline" class="min-h-11 flex-1 justify-center whitespace-normal min-[501px]:flex-none" :disabled="busy" @click="load">Atualizar do servidor</UButton>
      <UButton type="button" class="min-h-11 flex-1 justify-center whitespace-normal min-[501px]:flex-none" :disabled="busy||!version||uncertain||(enabled&&!addresses.trim())" @click="confirming=true;emit('busy',true)">{{busy?'Aguarde…':'Salvar encaminhamento'}}</UButton>
    </div>
    <Teleport to="body">
      <HubSuccessNotice v-if="success" title="Encaminhamento salvo!" :description="enabled?'O servidor confirmou o encaminhamento para: '+addresses+'. Uma cópia continuará na sua caixa.':'O servidor confirmou que o encaminhamento automático está desativado.'" @close="success=false;emit('busy',false)" />
      <MailActionConfirm v-if="confirming" class="z-[220]!" :trash="false" title="Alterar encaminhamento?" :description="enabled?'As novas mensagens e anexos serão encaminhados para: '+addresses+'. Uma cópia será mantida na caixa original.':'Desativar o encaminhamento automático desta conta? Uma cópia continuará sendo entregue na sua caixa.'" confirm-label="Confirmar alteração" @answer="save" />
    </Teleport>
  </section>
</template>
