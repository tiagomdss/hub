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
const confirmation=ref<'content'|'defaults'|null>(null)
function confirmSave(action:'content'|'defaults'){if(!busy.value)confirmation.value=action}
function answerSave(answer:boolean){const action=confirmation.value;confirmation.value=null;if(answer&&action==='content')void saveContent(true);else if(answer&&action==='defaults')void saveDefaults(true)}
async function enableNotifications(){
  if(!('Notification' in window)){notificationNotice.value='Este navegador não oferece notificações.';return}
  const permission=await Notification.requestPermission();update('notifications',permission==='granted');notificationNotice.value=permission==='granted'?'Notificações ativadas neste navegador.':'Notificações não autorizadas. Você pode liberar nas permissões do navegador.'
}
const emit=defineEmits<{close:[];saved:[];busy:[value:boolean]}>()
const items=ref<Signature[]>([]),selected=ref(''),name=ref(''),text=ref(''),newMessages=ref(''),replies=ref(''),busy=ref(false),error=ref(''),notice=ref(''),requestId=ref('')
const importSource=ref(''),importError=ref(''),importNotice=ref('')
function applyImportedHtml(source:string) {
  importError.value='';importNotice.value=''
  if(busy.value)return
  if(!source.trim() || source.length>SIGNATURE_HTML_LIMIT){importError.value='Use um HTML de até 300 mil caracteres.';return}
  const html=signatureInputHtml(source)
  if(!html){importError.value='Não encontrei conteúdo de assinatura permitido nesse HTML.';return}
  signatureHtml.value=initialSignatureHtml.value=html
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
// Reka Select reserves the empty string for its placeholder, not an option.
const selectedControl=computed({get:()=>selected.value||null,set:(value:string|null)=>{selected.value=value||'';choose()}})
const newMessagesControl=computed({get:()=>newMessages.value||null,set:(value:string|null)=>{newMessages.value=value||''}})
const repliesControl=computed({get:()=>replies.value||null,set:(value:string|null)=>{replies.value=value||''}})
const original=computed(()=>items.value.find(s=>s.id===selected.value))
async function refresh(){signatureReading.value=true;busy.value=true;error.value='';try{const data=await $fetch<{signatures:Signature[];newMessages:string;replies:string}>('/api/mail/signatures');items.value=data.signatures;newMessages.value=data.newMessages;replies.value=data.replies}catch(e:any){error.value=e?.data?.statusMessage||'Nao foi possivel carregar as assinaturas.'}finally{busy.value=false;signatureReading.value=false}}
function choose(){importSource.value='';importError.value='';importNotice.value='';const item=original.value;name.value=item?.name||'';text.value=item?.text||'';signatureHtml.value=item?.html||'';initialSignatureHtml.value=signatureHtml.value;editorRevision.value++;requestId.value=crypto.randomUUID();notice.value=''}
async function saveContent(confirmed:unknown=false){
  if(confirmed!==true){confirmSave('content');return}
  if(busy.value)return
  busy.value=true;error.value='';notice.value=''
  try{
    const result=await $fetch<{id:string}>('/api/mail/signatures',{method:'POST',retry:0,body:{action:'content',confirmed:true,id:selected.value||undefined,requestId:requestId.value,name:name.value,text:text.value,html:signatureHtml.value,previousVersion:original.value?.version}})
    await refresh();selected.value=result.id;choose();notice.value='Assinatura salva. Escolha abaixo onde usa-la e salve os padroes.';emit('saved')
  }catch(e:any){error.value=e?.data?.statusMessage||'Resultado nao confirmado. Atualize a lista antes de tentar novamente.'}finally{busy.value=false}
}
async function saveDefaults(confirmed:unknown=false){
  if(confirmed!==true){confirmSave('defaults');return}
  if(busy.value)return
  busy.value=true;error.value='';notice.value=''
  try{await $fetch('/api/mail/signatures',{method:'POST',retry:0,body:{action:'defaults',confirmed:true,newMessages:newMessages.value,replies:replies.value}});notice.value='Padroes salvos. Novos editores usarao estas assinaturas.';emit('saved')}catch(e:any){error.value=e?.data?.statusMessage||'Nao foi possivel confirmar os padroes. Atualize a lista.'}finally{busy.value=false}
}
function close(){if(busy.value||automationBusy.value||confirmation.value)return;emit('close')}
function keys(event:KeyboardEvent){if(props.embedded||selectOpen.value||confirmation.value)return;if(event.key==='Escape')close();if(event.key!=='Tab')return;const nodes=[...(panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[contenteditable=true]')||[])].filter(node=>node.getClientRects().length>0&&node.tabIndex>=0&&node.getAttribute('aria-disabled')!=='true');if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus()}}
onBeforeUnmount(()=>{if(!props.embedded&&previousFocus?.isConnected)previousFocus.focus()})
onMounted(async()=>{previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;requestId.value=crypto.randomUUID();if(!props.embedded)panel.value?.querySelector('button')?.focus();await refresh()})
useHubFeedback(notice)
</script>
<template>
  <div class="min-w-0">
  <Teleport to="body">
<MailActionConfirm v-if="confirmation" :title="confirmation==='content'?'Salvar assinatura?':'Salvar uso automático?'" :description="confirmation==='content'?'O conteúdo será salvo na sua conta. Os padrões de uso automático são salvos separadamente abaixo.':'As escolhas de assinatura para novas mensagens, respostas e encaminhamentos serão salvas na sua conta.'" confirm-label="Salvar" :trash="false" @answer="answerSave" />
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
<p class="my-5 text-xs leading-relaxed text-(--muted)">Sua assinatura de e-mail, com formatação, tabelas e logotipo. Nenhuma alteracao e salva automaticamente.</p>
<p v-if="error" class="text-sm text-error [overflow-wrap:anywhere]" role="alert">{{error}}</p>
<p v-if="notice" class="text-sm text-success [overflow-wrap:anywhere]" role="status">{{notice}}</p>
<p v-if="busy" role="status">Carregando...</p>
<div class="flex flex-wrap items-center justify-between gap-3">
<h3>Conteudo</h3>
<UButton type="button" color="neutral" variant="outline" @click="refresh" :disabled="busy">Atualizar lista</UButton>
</div>
<UFormField label="Assinatura">
<USelect v-model="selectedControl" placeholder="Criar nova assinatura" class="w-full" :portal="false" :items="[{value:null,label:'Criar nova assinatura'},...items.map(item=>({value:item.id,label:item.name+(item.hasHtml?' · HTML original':'')}))]" :disabled="busy" @update:open="selectOpen=$event" />
</UFormField>
<UFormField label="Nome">
<UInput v-model="name" class="w-full" :disabled="busy" maxlength="100" placeholder="Ex.: Profissional" />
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
<MailRichEditor signature-mode :key="selected+editorRevision" :initial-text="text" :initial-html="initialSignatureHtml" quote="" :disabled="busy" :allow-local-images="false" @change="value=>{text=value.text;signatureHtml=value.html}" />
<p class="my-4 rounded-lg border border-(--line) bg-(--soft) p-3 text-xs leading-relaxed text-(--blue)">Para o logotipo, use uma imagem hospedada em URL HTTPS. Imagens do computador estão disponíveis no editor de mensagens.</p>
<div class="my-5 rounded-lg border border-dashed border-(--line) bg-(--bg) p-4 [&_small]:text-[9px] [&_small]:tracking-widest [&_small]:text-(--muted) [&_pre]:mt-3 [&_pre]:whitespace-pre-wrap [&_pre]:font-sans [&_pre]:text-[13px] [&_pre]:leading-relaxed [&_pre]:[overflow-wrap:anywhere]">
<small>VERSÃO EM TEXTO SIMPLES</small>
<pre>{{text || 'Sua assinatura aparecera aqui.'}}</pre>
</div>
<UButton type="button" class="min-h-11 justify-center whitespace-normal" @click="saveContent" :disabled="busy||!name.trim()">Salvar assinatura</UButton>
<div class="mt-7 space-y-4 border-t border-(--line) pt-4 [&_p]:text-xs [&_p]:leading-relaxed [&_p]:text-(--muted)">
<h3>Usar automaticamente</h3>
<UFormField label="Novas mensagens">
<USelect v-model="newMessagesControl" placeholder="Sem assinatura" class="w-full" :portal="false" :items="[{value:null,label:'Sem assinatura'},...items.map(item=>({value:item.id,label:item.name}))]" :disabled="busy" @update:open="selectOpen=$event" />
</UFormField>
<UFormField label="Respostas e encaminhamentos">
<USelect v-model="repliesControl" placeholder="Sem assinatura" class="w-full" :portal="false" :items="[{value:null,label:'Sem assinatura'},...items.map(item=>({value:item.id,label:item.name}))]" :disabled="busy" @update:open="selectOpen=$event" />
</UFormField>
<p>A assinatura entra acima do texto citado. Mensagens ja abertas nao serao modificadas.</p>
<UButton type="button" color="neutral" variant="outline" class="min-h-11 justify-center whitespace-normal" @click="saveDefaults" :disabled="busy">Salvar padroes de uso</UButton>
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
