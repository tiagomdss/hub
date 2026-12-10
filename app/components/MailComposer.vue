<script setup lang="ts">
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
import { replyAddresses, prefixedSubject, originalMessageText, type Address } from '../utils/compose'
type Original = { id:string; subject:string; text?:string; html?:string; sender:string; date:number; from?:Address[]; to?:Address[]; cc?:Address[]; bcc?:Address[]; replyTo?:Address[]; attachments?:{part:string;name:string;size:number;inline:boolean}[] }
const props=defineProps<{account:string; mode:'new'|'reply'|'replyAll'|'forward'; original?:Original;draft?:Original;docked?:boolean;navigationPending?:boolean;appHidden?:boolean}>()
const emit=defineEmits<{close:[];saved:[];sent:[]}>()
const initial=props.original&&props.mode!=='forward'?replyAddresses(props.original.from,props.original.to,props.original.cc,props.original.replyTo,props.account,props.mode==='replyAll'):{to:'',cc:''}
const to=ref(initial.to),cc=ref(initial.cc),bcc=ref(''),subject=ref(props.original?prefixedSubject(props.original.subject,props.mode==='forward'):''),text=ref('')
const showCopies=ref(!!initial.cc),minimized=ref(false),expanded=ref(false),working=ref(false),uncertain=ref(false),failure=ref(''),notice=ref(''),draftId=ref('')
if(props.draft){to.value=props.draft.to?.map(a=>a.address).join(', ')||'';cc.value=props.draft.cc?.map(a=>a.address).join(', ')||'';bcc.value=props.draft.bcc?.map(a=>a.address).join(', ')||'';subject.value=props.draft.subject;draftId.value=props.draft.id;showCopies.value=!!cc.value||!!bcc.value}
const localFiles=ref<File[]>([]),requestId=ref(''),fileInput=ref<{inputRef?:HTMLInputElement}|null>(null)
const dragDepth=ref(0)
const sendConfirmation=ref<{emptySubject:boolean;description:string}|null>(null),subjectInput=ref<{inputRef?:HTMLInputElement}|null>(null)
let sendAnswer:((answer:boolean)=>void)|undefined
function askSend(summary:string){
  sendConfirmation.value={emptySubject:!subject.value.trim(),description:`${!subject.value.trim()?'Esta mensagem está sem assunto. Deseja enviar mesmo assim?\n\n':''}De: ${props.account}\n${summary}\nAssunto: ${subject.value.trim()||'(Sem assunto)'}\nAnexos: ${localFiles.value.length+forwarded.value.length}`}
  return new Promise<boolean>(resolve=>{sendAnswer=resolve})
}
async function confirmSending(answer:boolean){const empty=sendConfirmation.value?.emptySubject;sendConfirmation.value=null;const resolve=sendAnswer;sendAnswer=undefined;resolve?.(answer);if(!answer&&empty){await nextTick();subjectInput.value?.inputRef?.focus()}}
onBeforeUnmount(()=>{sendAnswer?.(false);sendAnswer=undefined})
function fileDrag(event:DragEvent){return Array.from(event.dataTransfer?.types||[]).includes('Files')}
function dragEnter(event:DragEvent){if(!fileDrag(event))return;event.preventDefault();if(!working.value&&!props.navigationPending)dragDepth.value++}
function dragOver(event:DragEvent){if(!fileDrag(event))return;event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect=working.value||props.navigationPending?'none':'copy'}
function dragLeave(event:DragEvent){if(fileDrag(event)){event.preventDefault();dragDepth.value=Math.max(0,dragDepth.value-1)}}
function dropFiles(event:DragEvent){
  if(!fileDrag(event))return
  event.preventDefault();event.stopPropagation();dragDepth.value=0
  if(working.value||props.navigationPending)return
  const items=Array.from(event.dataTransfer?.items||[])
  if(items.some(item=>item.webkitGetAsEntry?.()?.isDirectory)){failure.value='Arraste arquivos individuais. Pastas não podem ser anexadas.';return}
  attachFiles(Array.from(event.dataTransfer?.files||[]))
}
const formElement=ref<HTMLFormElement|null>(null)
const richEditor=ref<{applySignature:(next:string,html?:string)=>boolean;insertTemplate:(text:string)=>boolean}|null>(null),richHtml=ref('')
function applyTemplate(value:{subject:string;text:string}){if(working.value)return;if(richEditor.value?.insertTemplate(value.text)){if(!subject.value.trim())subject.value=value.subject;queueAutosave()}}
let autosaveTimer:ReturnType<typeof setTimeout>|undefined
const userEdited=ref(false)
const savedSnapshot=ref('')
const snapshot=()=>JSON.stringify([to.value,cc.value,bcc.value,subject.value,richHtml.value,text.value,forwarded.value,localFiles.value.map(f=>[f.name,f.size,f.lastModified])])
let applyingDefaultSignature=false
function queueAutosave(){
  if(applyingDefaultSignature)return
  userEdited.value=true;clearTimeout(autosaveTimer)
  if(props.navigationPending)return
  autosaveTimer=setTimeout(()=>{if(!props.navigationPending&&!working.value&&!uncertain.value&&bodyChanged.value&&!localFiles.value.length&&!richHtml.value.includes('data:image/'))void submit('draft')},15000)
}
watch([to,cc,bcc,subject,text,richHtml],()=>{if(userEdited.value)queueAutosave()})
function editorChanged(value:{text:string;html:string}){text.value=value.text;richHtml.value=value.html;if(props.draft&&!userEdited.value&&!savedSnapshot.value)savedSnapshot.value=snapshot()}
const quoted=props.original?`\n\n${props.mode==='forward'?'---------- Mensagem encaminhada ----------':'---------- Mensagem original ----------'}\nDe: ${props.original.sender}\nData: ${new Date(props.original.date).toLocaleString('pt-BR')}\nAssunto: ${props.original.subject}\n\n${originalMessageText(props.original.text,props.original.html)||'[Mensagem original sem texto disponível.]'}`:''
text.value=quoted
const forwarded=ref(props.draft?props.draft.attachments?.map(a=>a.part)||[]:props.mode==='forward'?props.original?.attachments?.filter(a=>!a.inline).map(a=>a.part)||[]:[])
const originalFiles=computed(()=>props.original?.attachments?.filter(file=>!file.inline)||[])
const missingOriginalFiles=computed(()=>originalFiles.value.filter(file=>!forwarded.value.includes(file.part)))
const replyAttachmentChoice=ref(false)
const askReplyAttachments=computed(()=>!props.draft&&props.mode==='replyAll'&&originalFiles.value.length>0&&!replyAttachmentChoice.value)
function includeOriginalFiles(){
  const parts=[...new Set([...forwarded.value,...missingOriginalFiles.value.map(file=>file.part)])]
  if(parts.length>25){failure.value='É possível incluir até 25 anexos originais.';return}
  forwarded.value=parts
  replyAttachmentChoice.value=true
  failure.value=''
}
watch([localFiles,forwarded],()=>queueAutosave(),{deep:true})
const totalSize=computed(()=>localFiles.value.reduce((s,f)=>s+f.size,0))
const heading=computed(()=>({new:'Nova mensagem',reply:'Responder',replyAll:'Responder a todos',forward:'Encaminhar'}[props.mode]))
const bodyChanged=computed(()=>savedSnapshot.value?snapshot()!==savedSnapshot.value:!!to.value||!!cc.value||!!bcc.value||!!subject.value||!!text.value.trim()||!!localFiles.value.length)
type Signature = {id:string;name:string;text:string;html?:string;hasHtml:boolean}
const signatures=ref<Signature[]>([]),signatureId=ref(''),defaultSignatureId=ref('')
const changedSignature=ref(false)
const signatureLabel=computed(()=>{
  if(props.draft&&!changedSignature.value)return 'Assinatura do rascunho'
  if(!signatureId.value)return 'Sem assinatura'
  return signatureId.value===defaultSignatureId.value?'Assinatura padrão':signatures.value.find(item=>item.id===signatureId.value)?.name||'Assinatura'
})
const signatureChoices=computed(()=>[
  {type:'label' as const,label:props.draft&&!changedSignature.value?'Inserir somente neste rascunho':'Somente nesta mensagem'},
  ...signatures.value.map(item=>({
    label:item.name+(item.id===defaultSignatureId.value?' (padrão)':''),
    icon:item.id===signatureId.value?'i-lucide-check':'i-lucide-pen-line',
    onSelect:()=>setSignature(item.id),
  })),
  ...(!props.draft||changedSignature.value?[{label:'Sem assinatura',icon:'i-lucide-circle-slash',onSelect:()=>setSignature('')}]:[]),
])
function setSignature(id:string,automatic=false){
  const item=signatures.value.find(signature=>signature.id===id)
  if((id&&!item)||working.value)return
  applyingDefaultSignature=automatic
  try{
    if(!richEditor.value?.applySignature(item?.text||'',item?.html)){
      notice.value='A assinatura foi editada. O texto foi preservado; ajuste-o diretamente na mensagem.'
      return
    }
    signatureId.value=id
    if(!automatic){changedSignature.value=true;queueAutosave()}
    else if(!userEdited.value)savedSnapshot.value=snapshot()
  }finally{applyingDefaultSignature=false}
}
onMounted(async()=>{
  requestId.value=crypto.randomUUID()
  if(formElement.value) void nextTick(()=>{
    if(props.appHidden||props.navigationPending)return
    const target=props.mode==='reply'||props.mode==='replyAll'?'.tiptap':props.draft?'input[aria-label="Assunto"]':'input[aria-label="Para"]'
    formElement.value?.querySelector<HTMLElement>(target)?.focus({preventScroll:true})
  })
  try{
    const data=await $fetch<{signatures:Signature[];newMessages:string;replies:string}>('/api/mail/signatures')
    signatures.value=data.signatures
    defaultSignatureId.value=props.mode==='new'?data.newMessages:data.replies
    if(!props.draft&&defaultSignatureId.value)setSignature(defaultSignatureId.value,true)
  }catch{notice.value='Assinaturas indisponíveis. Você pode continuar escrevendo sem assinatura.'}
})
function addFiles(event:Event){
  const chosen=[...((event.target as HTMLInputElement).files||[])]
  attachFiles(chosen);(event.target as HTMLInputElement).value=''
}
function attachFiles(chosen:File[]){
  if(!chosen.length||working.value)return
  const combined=[...localFiles.value,...chosen]
  if(combined.length>10||combined.reduce((s,f)=>s+f.size,0)>10_000_000){failure.value='Use ate 10 arquivos, com no maximo 10 MB no total.';return}
  localFiles.value=combined;failure.value='';notice.value=`${chosen.length} arquivo(s) anexado(s).`
}
async function discard(){if(working.value)return;if(bodyChanged.value&&!await confirmDialog('Descartar esta mensagem? As alteracoes nao salvas serao perdidas.'))return;emit('close')}
function shortcuts(event:KeyboardEvent){
  if(!(event.ctrlKey||event.metaKey)||props.navigationPending)return
  if(event.key.toLowerCase()==='s'){event.preventDefault();void submit('draft')}
  else if(event.key==='Enter'){event.preventDefault();void submit('send')}
}
function base64(file:File):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('Nao foi possivel ler o arquivo'));reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.readAsDataURL(file)})}
async function submit(action:'send'|'draft'){
  if(working.value||uncertain.value||sendConfirmation.value)return false
  clearTimeout(autosaveTimer)
  failure.value='';notice.value=''
  if(action==='send'){
    if(askReplyAttachments.value){failure.value='Escolha se deseja responder com ou sem os anexos originais.';return false}
    if(!to.value.trim()&&!cc.value.trim()&&!bcc.value.trim()){failure.value='Informe pelo menos um destinatario.';return}
    const summary=[to.value&&`Para: ${to.value}`,cc.value&&`Cc: ${cc.value}`,bcc.value&&`Cco: ${bcc.value}`].filter(Boolean).join('\n')
    if(!await askSend(summary))return false
  }
  working.value=true
  try{
    const files=await Promise.all(localFiles.value.map(async file=>({name:file.name,base64:await base64(file)})))
    const result=await $fetch<{id:string;action:string}>('/api/mail/compose',{method:'POST',retry:0,timeout:90000,body:{action,confirmed:true,to:to.value,cc:cc.value,bcc:bcc.value,subject:subject.value,text:text.value,html:richHtml.value,requestId:requestId.value,files,draftId:draftId.value||undefined,originalId:props.draft?.id||props.original?.id,replyType:props.mode==='forward'?'w':props.mode==='new'?undefined:'r',originalParts:forwarded.value}})
    if(action==='send'){emit('sent');emit('close')}
    else{draftId.value=result.id;savedSnapshot.value=snapshot();notice.value='Rascunho salvo.';requestId.value=crypto.randomUUID();emit('saved')}
    return true
  }catch(error:any){
    const status=error?.statusCode||error?.response?.status
    uncertain.value=!status||status>=500||status===409
    failure.value=error?.data?.statusMessage||'Resultado nao confirmado. Confira Enviados ou Rascunhos antes de repetir.'
    return false
  }finally{working.value=false}
}
watch(()=>props.navigationPending,value=>{if(value)clearTimeout(autosaveTimer);else if(userEdited.value&&bodyChanged.value)queueAutosave()})
defineExpose({saveForNavigation:()=>submit('draft')})
function beforeUnload(event:BeforeUnloadEvent){if(bodyChanged.value){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',beforeUnload))
onBeforeUnmount(()=>{clearTimeout(autosaveTimer);window.removeEventListener('beforeunload',beforeUnload)})
useHubFeedback(notice)
</script>
<template>
  <section v-show="!appHidden" class="mail-composer" :inert="navigationPending||!!sendConfirmation" :class="{minimized:!docked&&minimized,expanded:!docked&&expanded,docked,'file-dragging':dragDepth>0}" aria-label="Editor de mensagem" @keydown="shortcuts" @dragenter="dragEnter" @dragover="dragOver" @dragleave="dragLeave" @drop.capture="dropFiles">
    <div v-if="dragDepth>0" class="compose-drop-zone" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/></svg><strong>Solte os arquivos para anexar</strong><span>Até 10 arquivos · 10 MB no total</span></div>
    <div class="composer-heading"><UButton color="neutral" variant="ghost" class="composer-heading-title" @click="!docked&&(minimized=!minimized)" :aria-expanded="!minimized">{{ heading }}<small v-if="minimized">{{ subject || 'Sem assunto' }}</small></UButton><div><UButton color="neutral" variant="ghost" v-if="!docked" :disabled="working" @click="minimized=!minimized" :aria-label="minimized?'Abrir editor':'Minimizar editor'">{{minimized?'+':'−'}}</UButton><UButton color="neutral" variant="ghost" v-if="!docked" :disabled="working" @click="expanded=!expanded;minimized=false" :aria-label="expanded?'Reduzir editor':'Expandir editor'"><svg viewBox="0 0 24 24"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></UButton><UButton color="neutral" variant="ghost" :disabled="working" @click="discard" aria-label="Fechar editor" :title="docked?'Voltar ao correio':'Fechar editor'">×</UButton></div></div>
    <form ref="formElement" v-show="docked||!minimized" class="composer-form overflow-y-auto" @input="queueAutosave" @submit.prevent="submit('send')">
      <div class="compose-from py-2!">De <strong>{{account}}</strong></div>
      <div class="compose-field"><span>Para</span><MailRecipientInput v-model="to" :disabled="working" label="Para" placeholder="Nome ou e-mail" @edited="queueAutosave"/><UButton color="neutral" variant="ghost" type="button" @click="showCopies=!showCopies" :aria-expanded="showCopies">Cc / Cco</UButton></div>
      <div v-if="showCopies" class="compose-copies"><div class="compose-field"><span>Cc</span><MailRecipientInput v-model="cc" :disabled="working" label="Cc" placeholder="Cópias visíveis" @edited="queueAutosave"/></div><div class="compose-field"><span>Cco</span><MailRecipientInput v-model="bcc" :disabled="working" label="Cco" placeholder="Cópias ocultas" @edited="queueAutosave"/></div></div>
      <label class="compose-field"><span>Assunto</span><UInput ref="subjectInput" v-model="subject" class="min-w-0 flex-1" variant="none" :ui="{base:'w-full min-w-0 rounded-none border-0 bg-transparent px-0 py-3 text-[13px] text-(--ink) focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--blue)'}" :disabled="working" aria-label="Assunto" placeholder="Assunto da mensagem" /></label>
      <section v-if="askReplyAttachments" class="shrink-0 space-y-2 rounded-lg bg-(--soft) p-3" aria-labelledby="reply-attachments-title">
        <h3 id="reply-attachments-title" class="text-sm font-semibold">Responder a todos com os anexos originais?</h3>
        <p class="text-xs text-(--muted)">Arquivos na mensagem original: {{originalFiles.length}}.</p>
        <div class="flex flex-wrap gap-2">
          <UButton type="button" variant="soft" icon="i-lucide-paperclip" class="min-h-11" :disabled="working" @click="includeOriginalFiles">Com anexos</UButton>
          <UButton type="button" color="neutral" variant="outline" class="min-h-11" :disabled="working" @click="replyAttachmentChoice=true;failure=''">Sem anexos</UButton>
        </div>
      </section>
      <MailRichEditor ref="richEditor" :initial-text="draft?.text||quoted" :initial-html="draft?.html" :quote="quoted" :disabled="working" @change="editorChanged" @edited="queueAutosave" />
      <div v-if="!draft && !askReplyAttachments && (mode==='reply'||mode==='replyAll') && missingOriginalFiles.length" class="shrink-0 py-1">
        <UButton type="button" color="neutral" variant="soft" icon="i-lucide-paperclip" class="min-h-11 whitespace-normal text-left" :disabled="working" @click="includeOriginalFiles">Incluir anexos originais ({{missingOriginalFiles.length}})</UButton>
      </div>
      <div v-if="localFiles.length||forwarded.length" class="compose-attachments"><div v-for="(file,index) in localFiles" :key="index"><span>{{file.name}} <small>{{(file.size/1024).toFixed(1)}} KB</small></span><UButton color="neutral" variant="ghost" type="button" :disabled="working" @click="localFiles.splice(index,1)" :aria-label="'Remover '+file.name">×</UButton></div><div v-for="part in forwarded" :key="part"><span>{{(draft||original)?.attachments?.find(a=>a.part===part)?.name}} <small>Da mensagem original</small></span><UButton color="neutral" variant="ghost" type="button" :disabled="working" @click="forwarded=forwarded.filter(p=>p!==part)" aria-label="Remover anexo encaminhado">×</UButton></div></div>
      <p v-if="failure" class="compose-error" role="alert">{{failure}}<strong v-if="uncertain"> Envio bloqueado para evitar duplicidade.</strong></p><p v-if="notice" class="compose-notice" role="status">{{notice}}</p>
      <footer class="@container flex-wrap py-1.5!"><div class="min-w-0 flex-1 flex-wrap"><UButton color="primary" variant="solid" class="compose-send" title="Enviar (Ctrl/Cmd+Enter)" aria-keyshortcuts="Control+Enter Meta+Enter" :disabled="working||uncertain" type="submit">{{working?'Processando...':'Enviar'}}<svg viewBox="0 0 24 24"><path d="m3 3 19 9-19 9 4-9z M7 12h15"/></svg></UButton><UTooltip text="Salvar rascunho (Ctrl/Cmd+S)"><UButton color="neutral" variant="ghost" type="button" icon="i-lucide-save" aria-keyshortcuts="Control+S Meta+S" aria-label="Salvar rascunho" class="size-11 justify-center" :disabled="working||uncertain" @click="submit('draft')" /></UTooltip><UInput ref="fileInput" type="file" multiple hidden @change="addFiles" /><UButton color="neutral" variant="ghost" type="button" :disabled="working" @click="fileInput?.inputRef?.click()" aria-label="Anexar arquivos"><svg viewBox="0 0 24 24"><path d="m8 13 7-7a3 3 0 0 1 4 4L9 20a5 5 0 0 1-7-7L13 2"/></svg></UButton>
        <MailTemplates :account="account" :subject="subject" :text="text" :disabled="working" @apply="applyTemplate" />
        <UDropdownMenu v-if="signatures.length" :items="signatureChoices" :content="{side:'top',align:'start'}" :ui="{content:'z-[200] max-w-[min(22rem,90vw)]'}">
          <UButton type="button" color="neutral" variant="ghost" icon="i-lucide-signature" class="min-h-11! min-w-11! max-w-48 gap-1.5!" :disabled="working" :aria-label="'Assinatura desta mensagem: '+signatureLabel" :title="signatureLabel+' · alterar somente nesta mensagem'"><span class="hidden truncate min-[600px]:inline">{{signatureLabel}}</span><UIcon name="i-lucide-chevron-down" class="size-3" aria-hidden="true" /></UButton>
        </UDropdownMenu>
      </div><small v-if="localFiles.length" class="whitespace-nowrap">{{(totalSize/1000000).toFixed(1)}} / 10 MB</small></footer>
      <p v-if="localFiles.length||richHtml.includes('data:image/')" class="composer-footnote">Com imagens ou anexos locais, salve o rascunho para enviar os arquivos ao servidor.</p>
      <p v-else class="sr-only">Rascunho salvo automaticamente após 15 segundos sem editar. Ctrl/Cmd+S salva; Ctrl/Cmd+Enter solicita confirmação de envio.</p>
    </form>
  </section>
  <Teleport to="body"><MailActionConfirm v-if="sendConfirmation" style="z-index:230;white-space:pre-line" :title="sendConfirmation.emptySubject?'Enviar sem assunto?':'Enviar mensagem?'" :description="sendConfirmation.description" :confirm-label="sendConfirmation.emptySubject?'Enviar sem assunto':'Enviar mensagem'" :cancel-label="sendConfirmation.emptySubject?'Preencher assunto':'Voltar à mensagem'" eyebrow="ENVIO DE E-MAIL" :trash="false" @answer="confirmSending" /></Teleport>
</template>
