<script setup lang="ts">
import { signatureInputHtml, SIGNATURE_HTML_LIMIT } from '../utils/mail-signature-input'
const props=defineProps<{embedded?:boolean}>()
type Signature={id:string;name:string;text:string;html:string;version:string;hasHtml:boolean}
const section=ref('appearance')
const sections=[{id:'appearance',label:'Aparência'},{id:'signature',label:'Assinatura'},{id:'vacation',label:'Férias'},{id:'forwarding',label:'Encaminhamento'},{id:'rules',label:'Filtros'},{id:'privacy',label:'Privacidade'},{id:'account',label:'Conta'}]
const {preferences,update,syncNotice}=useMailPreferences()
const notificationNotice=ref('')
const rulesBusy=ref(false),senderBusy=ref(false)
const automationBusy=computed(()=>rulesBusy.value||senderBusy.value)
const motionAllowed=useHubMotion()
async function enableNotifications(){
  if(!('Notification' in window)){notificationNotice.value='Este navegador não oferece notificações.';return}
  const permission=await Notification.requestPermission();update('notifications',permission==='granted');notificationNotice.value=permission==='granted'?'Notificações ativadas neste navegador.':'Notificações não autorizadas. Você pode liberar nas permissões do navegador.'
}
const emit=defineEmits<{close:[];saved:[];busy:[value:boolean]}>()
const items=ref<Signature[]>([]),selected=ref(''),name=ref(''),text=ref(''),newMessages=ref(''),replies=ref(''),busy=ref(false),error=ref(''),notice=ref(''),requestId=ref('')
type Defaults={newMessages:string;replies:string}
type Action='content'|'defaults'|'delete'|'discard'
const feedbackArea=ref<'defaults'|'content'>('content')
const savedDefaults=ref<Defaults>({newMessages:'',replies:''})
const confirmation=ref<Action|null>(null),pendingSelection=ref(''),pendingRefresh=ref(false)
const version=ref(''),fresh=ref(false),editorBaseline=ref<{html:string;text:string}|null>(null)
const imported=ref(false),nameInput=ref<{inputRef?:HTMLInputElement}|null>(null)
const importSource=ref(''),importError=ref(''),importNotice=ref('')
function applyImportedHtml(source:string) {
  importError.value='';importNotice.value=''
  if(busy.value)return
  if(!source.trim() || source.length>SIGNATURE_HTML_LIMIT){importError.value='Use um HTML de até 300 mil caracteres.';return}
  const html=signatureInputHtml(source)
  if(!html){importError.value='Não encontrei conteúdo de assinatura permitido nesse HTML.';return}
  imported.value=true;signatureHtml.value=initialSignatureHtml.value=html
  editorRevision.value++;importSource.value=''
  importNotice.value='HTML aplicado ao editor. Confira antes de salvar.'
}
async function importFile(event:Event) {
  const input=event.target as HTMLInputElement,file=input.files?.[0]
  if(!file)return
  input.value=''
  importError.value='';importNotice.value=''
  if(!/\.html?$/i.test(file.name)||file.size>SIGNATURE_HTML_LIMIT){importError.value='Escolha um arquivo .html ou .htm de até 300 KB.';return}
  const revision=editorRevision.value
  try{const source=await file.text();if(revision===editorRevision.value)applyImportedHtml(source)}
  catch{importError.value='Não foi possível ler esse arquivo.'}
}
const signatureReading=ref(false)
watch([busy,signatureReading,automationBusy,confirmation],()=>emit('busy',(busy.value&&!signatureReading.value)||automationBusy.value||confirmation.value!==null))
const panel=ref<HTMLElement|null>(null)
const selectOpen=ref(false)
let previousFocus:HTMLElement|null=null
const signatureHtml=ref(''),initialSignatureHtml=ref(''),editorRevision=ref(0)
// Keep poppers above the modal, outside the scrolling form. Reka reserves '' for placeholders.
const menuUi={content:'z-[220] max-h-[min(18rem,var(--reka-select-content-available-height))]'}
const menuPosition={position:'popper' as const,align:'start' as const,sideOffset:4,collisionPadding:12}
const selectedControl=computed({get:()=>selected.value||undefined,set:(value:string|undefined)=>requestSelection(value||'')})
const newMessagesControl=computed({get:()=>newMessages.value||null,set:(value:string|null)=>{newMessages.value=value||''}})
const repliesControl=computed({get:()=>replies.value||null,set:(value:string|null)=>{replies.value=value||''}})
const original=computed(()=>items.value.find(s=>s.id===selected.value))
const savedItems=computed(()=>items.value.map(item=>({value:item.id,label:item.name})))
const defaultItems=computed(()=>[{value:null,label:'Sem assinatura'},...savedItems.value])
const defaultsDirty=computed(()=>newMessages.value!==savedDefaults.value.newMessages||replies.value!==savedDefaults.value.replies)
const contentDirty=computed(()=>imported.value||!!importSource.value||name.value!==(original.value?.name||'')||!!editorBaseline.value&&(text.value!==editorBaseline.value.text||signatureHtml.value!==editorBaseline.value.html))
function editorChanged(value:{html:string;text:string}){
  editorBaseline.value??={...value}
  text.value=value.text;signatureHtml.value=value.html
}
function choose(id:string){
  selected.value=id;const item=original.value
  importSource.value='';importError.value='';importNotice.value='';imported.value=false
  editorBaseline.value=null;name.value=item?.name||'';text.value=item?.text||''
  signatureHtml.value=item?.html||'';initialSignatureHtml.value=signatureHtml.value
  version.value=item?.version||'';editorRevision.value++;requestId.value=crypto.randomUUID();notice.value=''
}
function requestSelection(id:string){
  if(busy.value||!fresh.value)return
  if(id!==selected.value){
    if(contentDirty.value){pendingSelection.value=id;pendingRefresh.value=false;confirmation.value='discard';return}
    choose(id)
  }
  if(!id)void nextTick(()=>nameInput.value?.inputRef?.focus())
}
async function loadList(preserveDefaults=false){
  const data=await $fetch<{signatures:Signature[]}&Defaults>('/api/mail/signatures')
  const valid=(id:string)=>!id||data.signatures.some(s=>s.id===id)
  if(!preserveDefaults||newMessages.value===savedDefaults.value.newMessages||!valid(newMessages.value))newMessages.value=data.newMessages
  if(!preserveDefaults||replies.value===savedDefaults.value.replies||!valid(replies.value))replies.value=data.replies
  items.value=data.signatures;savedDefaults.value={newMessages:data.newMessages,replies:data.replies};fresh.value=true
}
function errorText(e:any,fallback:string){return e?.data?.data?.message||e?.data?.statusMessage||fallback}
async function refresh(){
  if(busy.value)return
  signatureReading.value=true;busy.value=true;error.value=''
  try{await loadList();choose(items.value.some(s=>s.id===selected.value)?selected.value:items.value[0]?.id||'')}
  catch(e){fresh.value=false;error.value=errorText(e,'Não foi possível carregar as assinaturas.')}
  finally{busy.value=false;signatureReading.value=false}
}
function requestRefresh(){
  if(contentDirty.value||defaultsDirty.value){pendingRefresh.value=true;confirmation.value='discard'}else void refresh()
}
const deletionDescription=computed(()=>{
  const uses=[savedDefaults.value.newMessages===selected.value?'novas mensagens':'',savedDefaults.value.replies===selected.value?'respostas e encaminhamentos':''].filter(Boolean)
  return (uses.length?'O padrão de '+uses.join(' e ')+' ficará em “Sem assinatura”.':'Nenhum padrão de uso será alterado.')+' Mensagens enviadas e rascunhos existentes não serão alterados. A exclusão é permanente.'
})
const dialog=computed(()=>{
  if(confirmation.value==='delete')return {title:'Excluir “'+original.value?.name+'”?',description:deletionDescription.value,label:'Excluir assinatura'}
  if(confirmation.value==='defaults')return {title:'Salvar uso automático?',description:'As escolhas valem para novos editores. Mensagens enviadas e rascunhos existentes não serão alterados.',label:'Salvar'}
  if(confirmation.value==='discard')return {title:'Descartar alterações não salvas?',description:pendingRefresh.value?'A atualização vai recarregar a versão salva da assinatura e os padrões de uso.':'As alterações desta assinatura não foram salvas.',label:'Descartar alterações'}
  return selected.value?{title:'Salvar alterações em “'+original.value?.name+'”?',description:'Somente esta assinatura será atualizada.',label:'Salvar'}:{title:'Criar “'+name.value.trim()+'”?',description:'A nova assinatura será salva separadamente, sem substituir as anteriores.',label:'Criar assinatura'}
})
function confirmAction(action:Action){if(!busy.value&&fresh.value)confirmation.value=action}
async function answerSave(answer:boolean){
  const action=confirmation.value;confirmation.value=null
  if(!answer||!action||busy.value)return
  if(action==='discard'){
    if(pendingRefresh.value)await refresh()
    else {choose(pendingSelection.value);if(!pendingSelection.value)await nextTick(()=>nameInput.value?.inputRef?.focus())}
    return
  }
  busy.value=true;error.value='';notice.value=''
  feedbackArea.value=action==='defaults'?'defaults':'content'
  let completed=false
  try{
    const body=action==='content'?{id:selected.value||undefined,requestId:requestId.value,name:name.value,text:text.value,html:signatureHtml.value,previousVersion:version.value||undefined}:
      action==='delete'?{id:selected.value,previousVersion:version.value,previousDefaults:savedDefaults.value}:
      {newMessages:newMessages.value,replies:replies.value,previousDefaults:savedDefaults.value}
    const result=await $fetch<{id?:string;warning?:string}>('/api/mail/signatures',{method:'POST',retry:0,body:{action,confirmed:true,...body}})
    completed=true;emit('saved')
    if(action==='defaults'){
      savedDefaults.value={newMessages:newMessages.value,replies:replies.value};notice.value='Padrões salvos para os próximos e-mails.'
    }else{
      await loadList(true)
      if(action==='content'){
        if(!result.id||!items.value.some(s=>s.id===result.id))throw new Error()
        choose(result.id);notice.value=result.warning||'Assinatura salva.'
      }else{choose(items.value[0]?.id||'');notice.value='Assinatura excluída.'}
    }
  }catch(e:any){
    const status=e?.response?.status||0
    if(completed||[0,401,404,409,502,503,504].includes(status))fresh.value=false
    error.value=completed?'Alteração confirmada, mas a lista não pôde ser recarregada. Atualize antes de continuar.':errorText(e,'Resultado não confirmado. Atualize a lista antes de repetir.')
  }finally{busy.value=false}
}
function close(){if(busy.value||automationBusy.value||confirmation.value)return;emit('close')}
function keys(event:KeyboardEvent){if(props.embedded||selectOpen.value||confirmation.value)return;if(event.key==='Escape')close();if(event.key!=='Tab')return;const nodes=[...(panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[contenteditable=true]')||[])].filter(node=>node.getClientRects().length>0&&node.tabIndex>=0&&node.getAttribute('aria-disabled')!=='true');if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus()}}
onBeforeUnmount(()=>{if(!props.embedded&&previousFocus?.isConnected)previousFocus.focus()})
onMounted(async()=>{previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;if(!props.embedded)panel.value?.querySelector('button')?.focus();await refresh()})
// Keep feedback inside this modal: global toasts otherwise cover the mobile controls.
</script>
<template>
  <div class="min-w-0">
  <Teleport to="body">
<MailActionConfirm v-if="confirmation" eyebrow="ASSINATURAS DO CORREIO" :title="dialog.title" :description="dialog.description" :confirm-label="dialog.label" :destructive="confirmation==='delete'" :trash="false" @answer="answerSave" />
</Teleport>
  <div :class="embedded?'block':'fixed inset-0 z-[95] flex justify-end bg-[#08121f]/50 backdrop-blur-sm'" @click.self="close" @keydown="keys">
<section ref="panel" :class="['flex min-w-0 flex-col text-(--ink)',embedded?'w-full':'h-dvh w-full max-w-[540px] border-l border-(--line) bg-(--surface) shadow-2xl']" :role="embedded?undefined:'dialog'" :aria-modal="embedded?undefined:true" :aria-labelledby="embedded?undefined:'signature-title'" :inert="confirmation!==null">
<header v-if="!embedded" class="flex min-h-[85px] shrink-0 items-center justify-between gap-4 p-5 sm:min-h-[100px] sm:px-7 sm:py-6 [&_p]:mb-2 [&_p]:text-[9px] [&_p]:tracking-widest [&_p]:text-(--muted) [&_h2]:text-2xl">
<div>
<p>CONFIGURACOES DO CORREIO</p>
<h2 id="signature-title">Configurações do correio</h2>
</div>
<UButton type="button" color="neutral" variant="outline" @click="close" :disabled="busy||automationBusy" aria-label="Fechar configuracoes do correio">×</UButton>
</header>
<nav :class="['mb-6 flex shrink-0 gap-1.5 overflow-x-auto border-b border-(--line) [scrollbar-width:thin]',embedded?'pb-4':'px-5 pb-4 sm:px-7']" aria-label="Seções das configurações">
<UButton type="button" color="neutral" variant="ghost" class="min-h-11 shrink-0 whitespace-nowrap border-0! ring-0! shadow-none! px-3! text-sm!" :class="[section===item.id?'bg-(--soft)! text-(--blue)!':'bg-transparent! text-(--muted)! hover:text-(--ink)!', motionAllowed ? 'settings-nav-motion' : 'transition-none!']" v-for="item in sections" :key="item.id" :aria-pressed="section===item.id" @click="(!busy || signatureReading) && !automationBusy && (section=item.id)" :aria-disabled="(busy&&!signatureReading)||automationBusy">{{item.label}}</UButton>
</nav>
<div v-show="section==='signature'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section==='signature' && motionAllowed ? 'animate-settings-arrive' : '']">
<p class="my-5 text-xs leading-relaxed text-(--muted)">Sua assinatura de e-mail, com formatação, tabelas e logotipo. Crie versões diferentes e escolha quando usar cada uma.</p>
<p v-if="error" class="text-sm text-error [overflow-wrap:anywhere]" role="alert">{{error}}</p>
<p v-if="busy" role="status">Carregando...</p>
<div class="flex flex-wrap items-center justify-between gap-3">
<h3>Minhas assinaturas <span class="text-sm font-normal text-(--muted)">({{items.length}})</span></h3>
<div class="flex flex-wrap items-center gap-2">
<UButton type="button" color="neutral" variant="ghost" icon="i-lucide-refresh-cw" @click="requestRefresh" :disabled="busy" aria-label="Atualizar lista" title="Atualizar lista" />
<UButton type="button" variant="soft" icon="i-lucide-plus" @click="requestSelection('')" :disabled="busy||!fresh">Nova assinatura</UButton>
</div>
</div>
<UFormField v-if="items.length" label="Assinatura">
<USelect v-model="selectedControl" placeholder="Nova assinatura (não salva)" class="w-full" :ui="menuUi" :content="menuPosition" :items="savedItems" :disabled="busy||!fresh" @update:open="selectOpen=$event" />
</UFormField>
<p class="text-xs text-(--muted)">{{selected?'Editando a assinatura selecionada.':'Criando uma nova assinatura. As existentes serão mantidas.'}}</p>
<UFormField label="Nome">
<UInput ref="nameInput" v-model="name" class="w-full" :disabled="busy" maxlength="100" placeholder="Ex.: Profissional" />
</UFormField>
<h3>Conteúdo da assinatura</h3>
<details class="rounded-lg border border-(--line) p-3">
<summary class="cursor-pointer text-sm font-semibold">Importar HTML</summary>
<p class="my-3 text-xs text-(--muted)">Use o código de “Copiar HTML” do Assinatura NTL ou abra um arquivo HTML. Isso substitui o conteúdo em edição, sem salvar na conta.</p>
<UTextarea v-model="importSource" class="w-full" :disabled="busy" :maxlength="SIGNATURE_HTML_LIMIT" aria-label="Código HTML da assinatura" placeholder="Cole o código HTML aqui" />
<UButton type="button" color="neutral" variant="outline" class="my-2" :disabled="busy||!importSource.trim()" @click="applyImportedHtml(importSource)">Aplicar código HTML</UButton>
<UFormField label="Ou importar arquivo HTML"><UInput type="file" class="w-full" accept=".html,.htm,text/html" :disabled="busy" aria-label="Arquivo HTML da assinatura" @change="importFile" /></UFormField>
<p v-if="importError" class="mt-2 text-sm text-error" role="alert">{{importError}}</p>
<p v-if="importNotice" class="mt-2 text-sm text-success" role="status">{{importNotice}}</p>
</details>
<MailRichEditor signature-mode :key="selected+editorRevision" :initial-text="text" :initial-html="initialSignatureHtml" quote="" :disabled="busy" :allow-local-images="false" @change="editorChanged" />
<p class="my-4 rounded-lg border border-(--line) bg-(--soft) p-3 text-xs leading-relaxed text-(--blue)">Para o logotipo, use uma imagem hospedada em URL HTTPS. Imagens do computador estão disponíveis no editor de mensagens.</p>
<div class="my-5 rounded-lg border border-dashed border-(--line) bg-(--bg) p-4 [&_small]:text-[9px] [&_small]:tracking-widest [&_small]:text-(--muted) [&_pre]:mt-3 [&_pre]:whitespace-pre-wrap [&_pre]:font-sans [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:[overflow-wrap:anywhere]">
<small>VERSÃO EM TEXTO SIMPLES</small>
<pre>{{text || 'Sua assinatura aparecerá aqui.'}}</pre>
</div>
<div class="flex flex-wrap justify-between gap-2">
<UButton type="button" @click="confirmAction('content')" :disabled="busy||!fresh||!name.trim()">{{selected?'Salvar alterações':'Criar assinatura'}}</UButton>
<UButton v-if="selected" type="button" color="error" variant="ghost" icon="i-lucide-trash-2" @click="confirmAction('delete')" :disabled="busy||!fresh">Excluir assinatura</UButton>
</div>
<p v-if="notice&&feedbackArea==='content'" class="text-sm text-(--ink) [overflow-wrap:anywhere]" role="status">{{notice}}</p>
<div class="mt-7 space-y-4 border-t border-(--line) pt-4 [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h3>Usar automaticamente</h3>
<UFormField label="Novas mensagens">
<USelect v-model="newMessagesControl" placeholder="Sem assinatura" class="w-full" :ui="menuUi" :content="menuPosition" :items="defaultItems" :disabled="busy||!fresh" @update:open="selectOpen=$event" />
</UFormField>
<UFormField label="Respostas e encaminhamentos">
<USelect v-model="repliesControl" placeholder="Sem assinatura" class="w-full" :ui="menuUi" :content="menuPosition" :items="defaultItems" :disabled="busy||!fresh" @update:open="selectOpen=$event" />
</UFormField>
<p>A assinatura entra acima do texto citado. Mensagens já abertas não serão modificadas.</p>
<UButton type="button" color="neutral" variant="outline" class="min-h-11 justify-center whitespace-normal" @click="confirmAction('defaults')" :disabled="busy||!fresh||!defaultsDirty">Salvar padrões de uso</UButton>
<p v-if="notice&&feedbackArea==='defaults'" role="status">{{notice}}</p>
</div>
</div>
<div v-if="section==='forwarding'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section && motionAllowed ? 'animate-settings-arrive' : '']">
<MailForwardingSettings @busy="rulesBusy=$event" />
</div>
<div :key="section" v-if="section==='vacation'||section==='rules'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section && motionAllowed ? 'animate-settings-arrive' : '']">
<MailAutomationSettings :key="section" :kind="section==='vacation'?'vacation':'rules'" @busy="rulesBusy=$event" />
<MailSenderSettings v-if="section==='rules'" @busy="senderBusy=$event" />
</div>
<div v-if="section==='appearance'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section && motionAllowed ? 'animate-settings-arrive' : '']">
<h3>Aparência e leitura</h3>
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Atualização automática" description="Verificar mensagens a cada 30 segundos enquanto esta aba estiver visível, sem fechar o e-mail ou editor." :model-value="preferences.autoRefresh" @update:model-value="update('autoRefresh',$event)" />
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>Notificações</h4>
<p>Avisos discretos, sem expor assunto ou remetente fora do Hub.</p>
<UButton type="button" color="neutral" variant="outline" v-if="!preferences.notifications" @click="enableNotifications">Ativar notificações</UButton>
<UButton type="button" color="neutral" variant="outline" v-else @click="update('notifications',false)">Desativar notificações</UButton>
<p v-if="notificationNotice" role="status">{{notificationNotice}}</p>
</div>
<URadioGroup class="my-5 rounded-xl border border-(--line) p-4" :ui="{fieldset:'m-0! min-w-0! border-0! p-0! gap-4',legend:'mb-4 text-sm font-semibold text-(--ink)',item:'min-h-11 gap-3',base:'size-5! min-h-5! min-w-5! rounded-full! border-0! p-0! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',label:'text-sm font-semibold text-(--ink)',description:'mt-1 text-sm leading-relaxed text-(--muted)'}" legend="Abrir e-mails" :model-value="preferences.windowedMail?'window':'panel'" :items="[{value:'panel',label:'Painel lateral',description:'Ler e escrever no espaço ao lado da lista.'},{value:'window',label:'Janela',description:'Ler em destaque e escrever em janela flutuante.'}]" @update:model-value="update('windowedMail',$event==='window')" />
<p class="text-xs text-(--muted)">Vale também para respostas, encaminhamentos e rascunhos.</p>
<p class="my-5 text-xs leading-relaxed text-(--muted)">{{syncNotice}} Aplicadas imediatamente, sem alterar o serviço de e-mail.</p>
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Agrupar mensagens por conversa" description="Reunir respostas do mesmo tópico usando as conversas do serviço de e-mail, sem alterar as mensagens." :model-value="preferences.grouped" @update:model-value="update('grouped',$event)" />
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Ocultar e-mails lidos" description="Mostrar só os não lidos nas listas e pesquisas, exceto em Enviados e Rascunhos. Você pode exibir os lidos temporariamente em cada pasta." :model-value="preferences.hideRead" @update:model-value="update('hideRead',$event)" />
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Lista compacta" description="Mais mensagens visíveis na mesma tela." :model-value="preferences.compact" @update:model-value="update('compact',$event)" />
<MailReadingSettings />
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Prévia das mensagens" description="Mostrar um trecho do conteúdo abaixo do assunto." :model-value="preferences.snippets" @update:model-value="update('snippets',$event)" />
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Animações da interface" description="Transições de pastas e painéis. Respeita a redução de movimento do sistema." :model-value="preferences.animations" @update:model-value="update('animations',$event)" />
</div>
<div v-if="section==='privacy'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section && motionAllowed ? 'animate-settings-arrive' : '']">
<h3>Privacidade e segurança</h3>
<USwitch class="w-full border-b border-(--line) py-5" :ui="{root:'flex-row-reverse justify-between gap-6',wrapper:'ms-0 min-w-0 flex-1',label:'text-[13px] font-semibold',description:'text-xs leading-relaxed',base:'shrink-0'}" label="Carregar imagens externas automaticamente" description="Imagens HTTPS abrem junto com o HTML. Isso pode informar seu IP e a abertura ao remetente. A escolha vale para as próximas mensagens abertas neste navegador." :model-value="preferences.remoteImages" @update:model-value="update('remoteImages',$event)" />
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>Você controla as imagens</h4>
<p>O carregamento automático está ativado por padrão. Desative acima para exigir autorização em cada mensagem. Endereços locais e conteúdo inseguro continuam bloqueados.</p>
</div>
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>HTML protegido</h4>
<p>Mensagens são exibidas em um ambiente isolado, sem scripts ou formulários. A opção de texto simples continua disponível no leitor.</p>
</div>
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>Envio sob seu controle</h4>
<p>Enviar exige confirmação. Rascunhos sem anexos locais são salvos após uma pausa na edição. Assinaturas e envio exigem sua ação.</p>
</div>
</div>
<div v-if="section==='account'" :class="['min-h-0 min-w-0 space-y-4 [&_h3]:text-lg',embedded?'pb-6':'overflow-y-auto px-5 pb-8 sm:px-7',section && motionAllowed ? 'animate-settings-arrive' : '']">
<h3>Conta e conexão</h3>
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>Seu correio</h4>
<p>Mensagens, pastas, anexos e assinaturas pertencem à sua conta no servidor. As preferências de aparência são sincronizadas com sua conta.</p>
</div>
<div class="space-y-2 border-b border-(--line) py-4 [&_h4]:text-sm [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h4>Acesso à conta</h4>
<p>A conexão usa seu login individual. Este painel não altera sua senha ou suas permissões.</p>
</div>
</div>
</section>
</div>
  </div>
</template>
