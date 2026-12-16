<script setup lang="ts">
const calendarImportRevision=useState('calendar-import-revision',()=>0)
import {spamSenderTarget,spamSenderNotice} from '~~/shared/mail-spam-senders'
import { pt_br } from '@nuxt/ui/locale'
import { useEventListener, useMediaQuery } from '@vueuse/core'
import {mailFolderGroups} from '~~/shared/mail-folder-tree'
import {mailCorrespondent} from '~~/shared/mail-correspondent'
import {mailPageLabel} from '~~/shared/mail-page-label'
import {mailDragIds} from '~~/shared/mail-drag'
import {mailDragPreview} from '~/utils/mail-drag-preview'
import {displayPersonName} from '~~/shared/person-name'
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
import {mailNotification} from '~~/shared/notification-preview'
import {hubDayRange,hasDayCommitments,type DaySummaryData} from '~~/shared/hub-day'
import {availableHubApps,hubApps,resolveHubApp,type HubAppId} from '~~/shared/hub-apps'
import type {ExternalHubApp} from '~~/shared/external-hub-app'
const nativeApp = ref<HubAppId>('mail')
const externalNav = useExternalHubNavigation({
  catalog: id => $fetch<{apps:ExternalHubApp[]}>('/api/hub/external-apps', {query:id ? {id} : undefined, retry:0, timeout:8000, cache:'no-store'}),
  hash: () => window.location.hash,
  origin: () => window.location.origin,
  replaceWithMail: () => {
    nativeApp.value = 'mail'
    history.replaceState(history.state,'',window.location.pathname+window.location.search+'#correio')
  }
})
const {apps:externalApps,active:externalApp,opening:externalOpening} = externalNav
const activeApp = computed(() => externalApp.value ? 'app/' + externalApp.value.id : externalOpening.value ? 'app/pending' : nativeApp.value)
const modules=useHubModules()
const launcherApps=computed(()=>availableHubApps(modules))
const currentApp=computed(()=>externalApp.value ?? hubApps.find(app=>app.id===nativeApp.value) ?? hubApps[0])
const ssoAvailable=ref(false),ssoBusy=ref(false)
onMounted(async()=>{
  const url=new URL(window.location.href)
  if(url.searchParams.has('sso_error')){
    url.searchParams.delete('sso_error');history.replaceState(history.state,'',url.pathname+url.search+url.hash)
    error.value='Não foi possível entrar pela conta NTL. Tente novamente ou use sua senha do correio.'
  }
  try{ssoAvailable.value=(await $fetch<{keycloak:boolean}>('/api/auth/options',{retry:0,timeout:5000})).keycloak}catch{/* Password sign-in remains available when SSO is unavailable. */}
})
async function startCorporateLogin(){
  if(ssoBusy.value)return
  ssoBusy.value=true;error.value=''
  try{
    const result=await $fetch<{url:string}>('/api/auth/start',{method:'POST',retry:0,timeout:15000})
    const target=new URL(result.url)
    if(target.origin!=='https://sso.ntl.com.br'||target.pathname!=='/realms/ucs/protocol/openid-connect/auth')throw Error('Invalid sign-in destination')
    window.location.assign(target.href)
  }catch{error.value='A entrada corporativa não está disponível agora. Use sua senha do correio ou tente novamente.';ssoBusy.value=false}
}
const chatTarget=ref('')
const realtimeChat=useChatRealtime()
onMounted(()=>watch(()=>[connected.value,email.value] as const,([online,account])=>{if(modules.chat&&online&&account)realtimeChat.start(account);else realtimeChat.reset()},{immediate:true}))
onBeforeUnmount(()=>realtimeChat.reset())
const calendarEditing=ref(false);
const showDaySummary=ref(false);
const daySummaryData=ref<DaySummaryData|null>(null)
let summarySequence=0
async function dailySummary(force=false){
  const sequence=++summarySequence,account=email.value.toLowerCase(),range=hubDayRange(Date.now()),key='hub-day-summary:'+account+':'+range.day
  if(force){daySummaryData.value=null;showDaySummary.value=true;return}
  try{if(sessionStorage.getItem(key))return}catch{}
  try{
    const data=await $fetch<DaySummaryData>('/api/calendar/events',{query:{start:range.start,end:range.end},retry:0,timeout:30000})
    if(sequence!==summarySequence||!connected.value||email.value.toLowerCase()!==account||hubDayRange(Date.now()).day!==range.day||!hasDayCommitments(data))return
    daySummaryData.value=data
    try{sessionStorage.setItem(key,'shown')}catch{}
    showDaySummary.value=true
  }catch{/* Automatic summaries must never interrupt login on a failed calendar query. */}
}
function syncHubApp(){
  const hash=window.location.hash
  if(externalNav.syncHash(hash)){nativeApp.value='mail';return}
  const app=resolveHubApp(hash,modules)
  if(hash && hash!==app.hash && hubApps.some(item=>item.hash===hash))history.replaceState(history.state,'',window.location.pathname+window.location.search+app.hash)
  nativeApp.value=app.id
}
function openHubApp(id:HubAppId){
  const app=launcherApps.value.find(item=>item.id===id)
  if(!app)return
  externalNav.syncHash(app.hash)
  nativeApp.value=app.id
  if(window.location.hash!==app.hash)window.location.hash=app.hash
}
function openExternalApp(id:string){
  if(!externalApps.value.some(app=>app.id===id && app.mode==='embed'))return
  const hash='#app/'+id
  if(window.location.hash!==hash)window.location.hash=hash
}
onMounted(()=>{
  watch(()=>connected.value ? email.value : '', account=>{void externalNav.setAccount(account)}, {immediate:true, flush:'sync'})
  syncHubApp();window.addEventListener('hashchange',syncHubApp)
});
onBeforeUnmount(()=>{window.removeEventListener('hashchange',syncHubApp);externalNav.dispose()});
useHead(()=>({title:currentApp.value.label+' | Hub NTL'}));
const { preferences: mailPreferences,restore:restoreMailPreferences } = useMailPreferences();
const accountHub=useAccountSettings();
useHubTheme();
useHubAccessibility();
const readerMinimized=ref(false),readerExpanded=ref(false);
const mobileFoldersOpen=ref(false);
const compactMail=useMediaQuery('(max-width: 760px)')
const notebookFoldersCollapsed=ref(false)
async function toggleNotebookFolders(collapsed:boolean){
  notebookFoldersCollapsed.value=collapsed
  await nextTick()
  document.getElementById(collapsed?'notebook-folders-show':'notebook-folders-hide')?.focus()
}
const mailDrawerBlocking=computed(()=>compactMail.value&&mobileFoldersOpen.value&&!draggedMessages.value.length)
function closeReader(){selected.value=null;conversationId.value='';++messageSequence;++conversationSequence;readerMinimized.value=false;readerExpanded.value=false}
const checkedMessages=ref<string[]>([]);
async function refreshFolderList(){try{folders.value=await $fetch<Folder[]>('/api/mail/folders')}catch(e){failure(e)}}
const selectionMode=ref(false);
const actionWorking=ref(false),draggedMessages=ref<string[]>([]),dropFolder=ref('');
const draggedConversation=ref<{id:string;conversationId?:string;folder:string}|null>(null),resolvingDrop=ref(false);
const quickActionUncertain=ref(false);
const actionConfirmation=ref<{title:string;description:string;confirmLabel:string;trash:boolean}|null>(null);
let resolveActionConfirmation:((answer:boolean)=>void)|undefined;
function answerActionConfirmation(answer:boolean){actionConfirmation.value=null;resolveActionConfirmation?.(answer);resolveActionConfirmation=undefined}
onBeforeUnmount(()=>answerActionConfirmation(false));
let clearDragPreview:(()=>void)|undefined
const pointerMail=ref<{id:string;x:number;y:number;startX:number;startY:number;pointerId:number;subject:string;active:boolean}|null>(null)
let suppressMailClick=false
let previousCursor='',previousSelection=''
function beginPointerMail(event:PointerEvent,id:string){
  if(event.button!==0||event.pointerType==='touch'||actionWorking.value||resolvingDrop.value)return
  const target=event.target as HTMLElement
  if(target.closest('input,a,[data-mail-action]')||!target.closest('.message'))return
  const message=messages.value.find(item=>item.id===id)
  if(!message)return
  pointerMail.value={id,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,pointerId:event.pointerId,subject:message.subject,active:false}
}
function finishPointerMail(){
  if(pointerMail.value?.active){document.documentElement.style.cursor=previousCursor;document.documentElement.style.userSelect=previousSelection}
  pointerMail.value=null
}
useEventListener('pointermove',(event:PointerEvent)=>{
  const drag=pointerMail.value
  if(!drag||drag.pointerId!==event.pointerId)return
  if(!drag.active&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)<7)return
  if(!drag.active){
    drag.active=true;suppressMailClick=true
    previousCursor=document.documentElement.style.cursor;previousSelection=document.documentElement.style.userSelect
    document.documentElement.style.cursor='grabbing';document.documentElement.style.userSelect='none'
    window.getSelection()?.removeAllRanges()
    const message=messages.value.find(item=>item.id===drag.id)
    draggedConversation.value=message?.conversationId?{id:drag.id,conversationId:message.conversationId,folder:folder.value}:null
    draggedMessages.value=selectionMode.value&&checkedMessages.value.includes(drag.id)?[...checkedMessages.value]:[drag.id]
    mobileFoldersOpen.value=true
  }
  event.preventDefault();drag.x=event.clientX;drag.y=event.clientY
  const id=document.elementFromPoint(drag.x,drag.y)?.closest<HTMLElement>('[data-mail-folder]')?.dataset.mailFolder
  dropFolder.value=id&&canDropMail(id)?id:''
},{passive:false})
useEventListener('pointerup',(event:PointerEvent)=>{
  if(pointerMail.value?.pointerId!==event.pointerId)return
  const active=pointerMail.value.active,id=dropFolder.value
  finishPointerMail()
  if(active&&id)void dropMessages(event,id)
  else endMessageDrag()
  if(active)setTimeout(()=>{suppressMailClick=false},0)
})
useEventListener('pointercancel',()=>{finishPointerMail();endMessageDrag();suppressMailClick=false})
useEventListener('blur',()=>{finishPointerMail();endMessageDrag();suppressMailClick=false})
useEventListener('keydown',(event:KeyboardEvent)=>{if(event.key==='Escape'){finishPointerMail();endMessageDrag()}})
onBeforeUnmount(finishPointerMail)
function endMessageDrag(){clearDragPreview?.();clearDragPreview=undefined;draggedMessages.value=[];draggedConversation.value=null;dropFolder.value=''}
onBeforeUnmount(endMessageDrag)
function startMessageDrag(event:DragEvent,id:string){
  if(actionWorking.value||resolvingDrop.value||!event.dataTransfer){event.preventDefault();return}
  const message=messages.value.find(item=>item.id===id)
  if(!message){event.preventDefault();return}
  clearDragPreview?.()
  window.getSelection()?.removeAllRanges()
  draggedConversation.value=message.conversationId?{id,conversationId:message.conversationId,folder:folder.value}:null
  draggedMessages.value=selectionMode.value&&checkedMessages.value.includes(id)?[...checkedMessages.value]:[id]
  mobileFoldersOpen.value=true
  event.dataTransfer.setData('application/x-hub-mail',JSON.stringify(draggedMessages.value))
  event.dataTransfer.effectAllowed='move'
  clearDragPreview=mailDragPreview(document,event.dataTransfer,{subject:message.subject,count:draggedMessages.value.length,grouped:!!message.conversationId})
}
function canDropMail(id:string){return draggedMessages.value.length>0&&!actionWorking.value&&!resolvingDrop.value&&id!==folder.value&&!['1','14'].includes(id)&&folders.value.some(item=>item.id===id)}
function dragFolderOver(event:DragEvent,id:string){if(!canDropMail(id)){dropFolder.value='';return}event.preventDefault();dropFolder.value=id;if(event.dataTransfer)event.dataTransfer.dropEffect='move'}
async function quickRowAction(action:string,message:Message){
  if(actionWorking.value||resolvingDrop.value||actionConfirmation.value)return
  const source=folder.value
  resolvingDrop.value=true
  try{
    const ids=await mailDragIds(message,source,async(cid,sourceFolder)=>{
      return await $fetch<{messages:{id:string}[];more:boolean}>('/api/mail/conversation',{query:{id:cid,folder:sourceFolder},retry:0,timeout:15000})
    })
    await quickMessageAction(action,ids)
  }catch(e:any){error.value=e?.message||'Não foi possível preparar a ação.'}
  finally{resolvingDrop.value=false}
}
async function dropMessages(event:DragEvent|PointerEvent,id:string){
  if(!canDropMail(id))return
  event.preventDefault()
  let ids=[...draggedMessages.value]
  const conversation=draggedConversation.value
  endMessageDrag()
  if(id===folder.value)return
  resolvingDrop.value=true
  try{
    if(conversation)ids=await mailDragIds(conversation,conversation.folder,async(cid,source)=>{
      return await $fetch<{messages:{id:string}[];more:boolean}>('/api/mail/conversation',{query:{id:cid,folder:source},retry:0,timeout:15000})
    })
    await quickMessageAction('move',ids,id)
  }catch(e:any){error.value=e?.message||'Não foi possível preparar a movimentação.'}
  finally{resolvingDrop.value=false}
}
async function quickMessageAction(action:string,ids:string[],target?:string){
  if(actionWorking.value||actionConfirmation.value||!ids.length)return;
  if(quickActionUncertain.value){error.value='Atualize a caixa e confira o resultado anterior antes de repetir a ação.';return}
  const labels:Record<string,string>={flag:'Favoritar',unflag:'Remover favorito',read:'Marcar como lida',unread:'Marcar como não lida',trash:'Mover para lixeira',move:'Mover para '+folders.value.find(f=>f.id===target)?.name};
  const trash=action==='trash'||(action==='move'&&target==='3');
  const senderTarget=spamSenderTarget(action,folder.value,target)
  actionConfirmation.value={title:trash?'Mover para a lixeira?':action==='move'?'Mover mensagens?':'Confirmar alteração?',description:(action==='move'&&!trash?`${ids.length} mensagem(ns) serão movidas para “${folders.value.find(f=>f.id===target)?.name||'a pasta selecionada'}”.`: `${labels[action]}: ${ids.length} mensagem(ns).`)+spamSenderNotice(senderTarget),confirmLabel:trash?'Mover para lixeira':action==='move'?'Mover mensagens':'Confirmar',trash};
  if(!await new Promise<boolean>(resolve=>{resolveActionConfirmation=resolve}))return;
  actionWorking.value=true;
  try{const result=await $fetch<{senderWarning?:string}>('/api/mail/actions',{method:'POST',retry:0,timeout:35000,body:{action,ids,folder:target,senderTarget,confirmed:true,requestId:crypto.randomUUID()}});actionNotice.value=result.senderWarning||'Alteração confirmada.';await managedMessages(undefined,action)}
  catch(e:any){const status=e?.statusCode||e?.response?.status;quickActionUncertain.value=!status||status>=500||status===409;error.value=e?.data?.statusMessage||'Resultado não confirmado. Atualize e confira a caixa antes de repetir.'}
  finally{actionWorking.value=false}
}
function toggleSelection(){selectionMode.value=!selectionMode.value;checkedMessages.value=[]}
function toggleMessageSelection(id:string){checkedMessages.value=checkedMessages.value.includes(id)?checkedMessages.value.filter(value=>value!==id):[...checkedMessages.value,id]}
async function managedMessages(warning?:string, action?:string) {
  if (warning) actionNotice.value = warning
  const keepReader = action === 'read' && unreadOnly.value
  if (!keepReader) closeReader()
  const owner = email.value
  const page = load({ keepReader })
  const sequence = loadSequence
  await page
  if (sequence !== loadSequence || !connected.value || email.value !== owner) return
  try {
    const tree = await $fetch<Folder[]>('/api/mail/folders')
    if (sequence === loadSequence && connected.value && email.value === owner) folders.value = tree
  } catch (e) {
    if (sequence === loadSequence && connected.value && email.value === owner) failure(e)
  }
}
const conversationMessages = ref<Message[]>([]), conversationId = ref(''), conversationMore = ref(false), conversationBusy = ref(false);
let conversationSequence = 0;
type Folder = { id: string; name: string; unread: number; total?: number; ancestors: string[] };
const folderSearch = ref(""),organizeFolders = ref(false);
const sortFolders=computed({get:()=>accountHub.settings.value.folders.sort,set:(sort:boolean)=>{void accountHub.update({folders:{...accountHub.settings.value.folders,sort}})}});
const collapsedFolders=computed({get:()=>accountHub.settings.value.folders.collapsed,set:(collapsed:string[])=>{void accountHub.update({folders:{...accountHub.settings.value.folders,collapsed}})}});
const favorites=computed({get:()=>accountHub.settings.value.folders.favorites,set:(favorites:string[])=>{void accountHub.update({folders:{...accountHub.settings.value.folders,favorites}})}});
const folderGroups=computed(()=>mailFolderGroups(folders.value,collapsedFolders.value,favorites.value,folderSearch.value,sortFolders.value));
const hasChildren = (f: Folder) =>
  folders.value.some((child) => child.ancestors.at(-1) === f.id);
const personalParentFolders=computed(()=>folders.value.filter(f=>!['1','2','3','4','5','6','14'].includes(f.id)&&!f.ancestors.some(id=>['2','3','4','5','6'].includes(id))&&hasChildren(f)).map(f=>f.id));
const personalFoldersCollapsed=computed(()=>personalParentFolders.value.some(id=>collapsedFolders.value.includes(id)));
function togglePersonalFolders(){const ids=personalParentFolders.value;collapsedFolders.value=personalFoldersCollapsed.value?collapsedFolders.value.filter(id=>!ids.includes(id)):[...new Set([...collapsedFolders.value,...ids])]}
function toggleFolder(id: string) {
  collapsedFolders.value = collapsedFolders.value.includes(id)
    ? collapsedFolders.value.filter((x) => x !== id)
    : [...collapsedFolders.value, id];
}
function prepareFolderLeave(element: Element) {
  // Exiting rows must not remain keyboard-accessible during their animation.
  element.setAttribute("inert", "");
}
function toggleFavorite(id: string) {
  favorites.value = favorites.value.includes(id)
    ? favorites.value.filter((x) => x !== id)
    : [...favorites.value, id];
}
const folderIcon = (id: string) =>
  ({ "2": "inbox", "5": "sent", "6": "draft", "4": "spam", "3": "trash" })[
    id
  ] || "folder";
const folderPaths: Record<string, string> = {
  inbox: "M3 4h18v15H3z M3 13h5l2 3h4l2-3h5",
  sent: "m3 3 19 9-19 9 4-9z M7 12h15",
  draft: "M5 3h10l4 4v14H5z M15 3v5h4 M8 12h8 M8 16h5",
  spam: "m12 3 10 18H2z M12 9v5 M12 17h.01",
  trash: "M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7",
  folder: "M3 7V4h7l3 3h8v13H3z",
};
type MailAddress = { name: string; address: string };
type Attachment = { part: string; name: string; type: string; size: number; inline: boolean };
type Message = {
  calendarInvite?:boolean;
  bodyWarning?:string;
  flagged?: boolean;
  conversationId?: string;
  count?: number;
  id: string;
  subject: string;
  sender: string;
  snippet: string;
  date: number;
  unread: boolean;
  text?: string;
  html?: string;
  blockedImages?: number;
  remoteAllowed?: boolean;
  from?: MailAddress[];
  to?: MailAddress[];
  cc?: MailAddress[];
  bcc?: MailAddress[];
  replyTo?: MailAddress[];
  size?: number;
  messageId?: string;
  attachments?: Attachment[];
};
const showMessageDetails = ref(false), previewFile = ref<Attachment | null>(null), previewText = ref(''), previewLoading = ref(false), previewError = ref('');
const composer = ref<{mode:'new'|'reply'|'replyAll'|'forward';original?:Message;draft?:Message}|null>(null);
const composerHandle=ref<{saveForNavigation:()=>Promise<boolean|undefined>}|null>(null);
const pendingFolder=ref<string|null>(null),savingToLeave=ref(false),leaveError=ref(''),leaveDialog=ref<HTMLElement|null>(null);
let leaveOrigin:HTMLElement|null=null;
watch(pendingFolder,async id=>{if(id!==null){await nextTick();leaveDialog.value?.querySelector<HTMLElement>('button')?.focus()}});
function cancelFolderChange(){if(savingToLeave.value)return;pendingFolder.value=null;leaveError.value='';void nextTick(()=>leaveOrigin?.focus())}
function leaveKeys(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();cancelFolderChange()}if(event.key==='Tab'){const buttons=[...(leaveDialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')||[])];if(!buttons.length){event.preventDefault();return}if(event.shiftKey&&document.activeElement===buttons[0]){event.preventDefault();buttons.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===buttons.at(-1)){event.preventDefault();buttons[0]?.focus()}}}
async function saveAndChangeFolder(){
  if(savingToLeave.value||pendingFolder.value===null)return;
  savingToLeave.value=true;leaveError.value='';
  try{
    const saved=await composerHandle.value?.saveForNavigation();
    if(!saved){leaveError.value='Não foi possível confirmar o salvamento. O editor continua aberto. Se há uma gravação em andamento, aguarde e tente novamente; em caso de resultado incerto, confira Rascunhos antes de repetir.';return}
    const target=pendingFolder.value;
    composer.value=null;pendingFolder.value=null;folder.value=target;offset.value=0;await load();
  }catch{leaveError.value='Falha ao salvar. Mantivemos a mensagem aberta para você não perder o conteúdo.'}
  finally{savingToLeave.value=false}
}
const actionNotice = ref('');
useHubFeedback(actionNotice);
let actionNoticeTimer:ReturnType<typeof setTimeout>|undefined;
watch(actionNotice,value=>{clearTimeout(actionNoticeTimer);if(value)actionNoticeTimer=setTimeout(()=>{actionNotice.value=''},5000)});
onBeforeUnmount(()=>clearTimeout(actionNoticeTimer));
const showSignatureSettings = ref(false);
let composeOrigin: HTMLElement | null = null
function startCompose(mode:'new'|'reply'|'replyAll'|'forward') {
  if(composer.value){error.value='Ja existe uma mensagem aberta. Finalize ou feche o editor antes de abrir outra.';return}
  if(mode!=='new'&&!selected.value)return;
  composeOrigin=document.activeElement instanceof HTMLElement ? document.activeElement : null
  composer.value={mode,original:mode==='new'?undefined:structuredClone(toRaw(selected.value!))};actionNotice.value='';
}
function closeComposer(){
  composer.value=null
  const origin=composeOrigin
  composeOrigin=null
  void nextTick(()=>{
    if(activeApp.value!=='mail')return
    if(origin?.isConnected && origin.getClientRects().length)origin.focus({preventScroll:true})
    else document.querySelector<HTMLButtonElement>('.new-message-button:not([disabled])')?.focus({preventScroll:true})
  })
}
function composerSaved(){actionNotice.value='Rascunho salvo. Voce pode continuar editando.'}
const sentFlight=ref(0),flightCounter=ref(0);
function composerSent(){actionNotice.value='Mensagem enviada.';if(mailPreferences.value.animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.reducedMotion!=='true')sentFlight.value=++flightCounter.value}
const previewDialog = ref<HTMLElement | null>(null);
let previewSequence = 0, previewFocus: HTMLElement | null = null;
const attachmentUrl = (file: Attachment, preview = false) => `/api/mail/attachment?id=${encodeURIComponent(selected.value?.id || '')}&part=${encodeURIComponent(file.part)}${preview ? '&preview=1' : ''}`;
const canPreview = (file: Attachment) => ['image/png','image/jpeg','image/gif','image/webp','text/plain'].includes(file.type) && file.size <= 5_000_000;
const { downloading, downloadAttachment } = useMailAttachmentDownload()
const byteSize = (value = 0) => value < 1024 ? `${value} B` : value < 1048576 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1048576).toFixed(1)} MB`;
const addressLabel = (items: MailAddress[] = []) => items.map(item => item.name && item.name !== item.address ? `${displayPersonName(item.name)} <${item.address}>` : item.address).join(', ');
async function previewAttachment(file: Attachment) {
  previewFocus = document.activeElement as HTMLElement;
  const sequence = ++previewSequence;
  previewFile.value = file; previewText.value = ''; previewError.value = ''; previewLoading.value = true;
  await nextTick(); previewDialog.value?.querySelector<HTMLButtonElement>('button')?.focus();
  if (file.type !== 'text/plain') return;
  try {
    const text = await $fetch<string>(attachmentUrl(file, true), { responseType: 'text' });
    if (sequence === previewSequence) previewText.value = text.slice(0, 200_000);
  } catch { if (sequence === previewSequence) previewError.value = 'Nao foi possivel visualizar este anexo.'; }
  finally { if (sequence === previewSequence) previewLoading.value = false; }
}
function closePreview() { ++previewSequence; previewFile.value = null; previewText.value = ''; previewFocus?.focus(); }
function previewKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closePreview();
  if (event.key !== 'Tab') return;
  const nodes = [...(previewDialog.value?.querySelectorAll<HTMLElement>('button,a[href]') || [])];
  const first = nodes[0], last = nodes.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
}
const textMode = ref(false);
const email = ref(""),
  password = ref(""),
  connected = ref(false),
  busy = ref(false),
  error = ref("");
const { $hubSession: hubSession } = useNuxtApp();
const sessionExpired = hubSession.expired;
watch(() => connected.value ? email.value : "", hubSession.setAccount, { flush: "sync" });
onBeforeUnmount(() => hubSession.setAccount(""));
const folders = ref<Folder[]>([]),
  messages = ref<Message[]>([]),
  selected = ref<Message | null>(null);
watch(() => selected.value?.id, () => { showMessageDetails.value = false; if (previewFile.value) closePreview(); });
const folder = ref("2"),
  offset = ref(0),
  more = ref(false);
const searchInput = ref(""),
  searchField = ref("all"),
  appliedSearch = ref(""),
  appliedField = ref("all");
const showSearchFilters = ref(false);
const emptyFilters = () => ({
  from: "",
  to: "",
  subject: "",
  content: "",
  after: "",
  before: "",
  unread: false,
  attachment: false,
});
const filters = ref(emptyFilters()),
  appliedFilters = ref(emptyFilters());
const filterCount = computed(
  () => Object.values(appliedFilters.value).filter(Boolean).length,
);
const searchActive = computed(
  () => !!appliedSearch.value || filterCount.value > 0,
);
async function searchMail() {
  if (
    filters.value.after &&
    filters.value.before &&
    filters.value.after >= filters.value.before
  ) {
    error.value = "A data inicial deve ser anterior a data final.";
    return;
  }
  appliedSearch.value = searchInput.value.trim();
  appliedField.value = searchField.value;
  appliedFilters.value = { ...filters.value };
  showSearchFilters.value = false;
  offset.value = 0;
  await load();
}
async function clearMailSearch() {
  searchInput.value = "";
  appliedSearch.value = "";
  searchField.value = "all";
  appliedField.value = "all";
  filters.value = emptyFilters();
  appliedFilters.value = emptyFilters();
  offset.value = 0;
  await load();
}
// A local peek never changes the saved preference or overrides an explicit
// unread search. Sent messages and drafts normally have no unread flag.
const showReadHere = ref(false)
const canToggleRead = computed(() => mailPreferences.value.hideRead &&
  folder.value !== '5' && folder.value !== '6' && !appliedFilters.value.unread)
const unreadOnly = computed(() => appliedFilters.value.unread || (canToggleRead.value && !showReadHere.value))
watch([folder, connected, email, () => mailPreferences.value.hideRead], () => {
  showReadHere.value = false
}, { flush: 'sync' })
watch([() => mailPreferences.value.grouped, () => mailPreferences.value.hideRead], ([grouped], [previousGrouped]) => {
  if (!connected.value) return
  offset.value = 0
  void load({ keepReader: grouped === previousGrouped })
})
function toggleReadVisibility() {
  showReadHere.value = !showReadHere.value
  offset.value = 0
  void load({ keepReader: true })
}
const pageReady=ref(false)
const pageSummary=computed(()=>mailPageLabel({
  offset:offset.value,length:messages.value.length,more:more.value,
  grouped:mailPreferences.value.grouped && folder.value!=='6',
  filtered:searchActive.value || unreadOnly.value,folderTotal:folders.value.find(item=>item.id===folder.value)?.total
}))
async function fetchMessagePage() {
  const active = appliedFilters.value
  const query = {
    folder:folder.value, grouped:mailPreferences.value.grouped?'1':'0',
    q:appliedSearch.value, field:appliedField.value, ...active,
    unread:unreadOnly.value?'1':'0', attachment:active.attachment?'1':'0',
  }
  const request = (offset:number) => $fetch<{ messages:Message[]; more:boolean }>('/api/mail/messages', {
    query:{ ...query, offset }, retry:0, timeout:20000,
  })
  const listing = loadSequence
  let pageOffset = offset.value
  let result = await request(pageOffset)
  // Reading or marking the last unread item may empty the last page. Use
  // the previous page, without closing the message or changing views early.
  if (listing === loadSequence && query.unread === '1' && pageOffset && !result.messages.length && !result.more) {
    pageOffset = Math.max(0, pageOffset - 30)
    result = await request(pageOffset)
  }
  return { ...result, pageOffset }
}
function applyMessagePage(page:Awaited<ReturnType<typeof fetchMessagePage>>) {
  offset.value = page.pageOffset
  messages.value = page.messages
  more.value = page.more
  pageReady.value = true
}
let loadSequence = 0,
  messageSequence = 0;
let readRefreshSequence=0;
const lastBackgroundUpdate=ref(''),refreshingMailbox=ref(false);
async function backgroundRefresh(){
  if(!connected.value||busy.value||selectionMode.value||pendingFolder.value!==null||actionConfirmation.value)return;
  const listing=loadSequence,reads=readRefreshSequence,account=email.value;
  refreshingMailbox.value=true;
  try{
    const [result,updatedFolders]=await Promise.all([fetchMessagePage(),$fetch<Folder[]>('/api/mail/folders',{timeout:20000,retry:0})]);
    if(listing!==loadSequence||reads!==readRefreshSequence||!connected.value||email.value!==account||selectionMode.value)return;
    const previous=new Set(messages.value.map(m=>m.id)),latest=Math.max(0,...messages.value.map(m=>m.date));
    const incoming=folder.value==='2'&&offset.value===0&&!searchActive.value?result.messages.filter(m=>!previous.has(m.id)&&m.date>latest):[];
    applyMessagePage(result);folders.value=updatedFolders;
    lastBackgroundUpdate.value=new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'}).format(new Date());
    if(incoming.length){actionNotice.value=`${incoming.length} nova(s) mensagem(ns) na caixa de entrada.`;if(mailPreferences.value.notifications&&'Notification' in window&&Notification.permission==='granted'){try{new Notification(mailNotification(incoming).title,{body:mailNotification(incoming).body,tag:'hub-new-mail'})}catch{}}}
  }catch(e){
    if(connected.value&&email.value===account)void hubSession.confirmExpiry(e);
    throw e;
  }finally{refreshingMailbox.value=false}
}
useMailPolling(computed(()=>connected.value&&!sessionExpired.value&&mailPreferences.value.autoRefresh),computed(()=>busy.value||selectionMode.value||pendingFolder.value!==null||actionWorking.value||!!actionConfirmation.value),backgroundRefresh);
async function messageOpened(id:string,wasUnread=conversationMessages.value.find(item=>item.id===id)?.unread ?? true){
  // Opening an already-read email does not change the folder or list. Keep the
  // body request, but skip both expensive reconciliation requests in that case.
  if(!wasUnread)return;
  const current=messages.value.find(message=>message.id===id&&!message.conversationId);
  const member=conversationMessages.value.find(message=>message.id===id);
  if(current){
    current.unread=false;
    if(unreadOnly.value)messages.value=messages.value.filter(message=>message!==current);
  }
  if(member)member.unread=false;
  const sequence=++readRefreshSequence,listing=loadSequence,owner=email.value;
  const [page,tree]=await Promise.allSettled([
    fetchMessagePage(),$fetch<Folder[]>('/api/mail/folders',{timeout:20000,retry:0})
  ]);
  if(sequence!==readRefreshSequence||listing!==loadSequence||!connected.value||email.value!==owner)return;
  if(page.status==='fulfilled')applyMessagePage(page.value)
  if(tree.status==='fulfilled')folders.value=tree.value;
}
function failure(e: any) {
  void hubSession.confirmExpiry(e);
  error.value =
    e?.data?.statusMessage ||
    "Nao foi possivel concluir a consulta. Tente novamente.";
}
async function load({ keepReader = false } = {}) {
  selectionMode.value=false;
  checkedMessages.value=[];
  if (!keepReader) {
    ++conversationSequence;
    conversationMessages.value=[];conversationId.value='';conversationMore.value=false;conversationBusy.value=false;
    ++messageSequence;
    selected.value = null;
  }
  const sequence = ++loadSequence;
  pageReady.value=false;more.value=false;
  busy.value = true;
  error.value = "";
  try {
    const result = await fetchMessagePage();
    // A read completed while the filter was changing: its newer listing wins.
    if (sequence === loadSequence && !pageReady.value) {
      applyMessagePage(result)
      quickActionUncertain.value = false;
    }
  } catch (e) {
    if (sequence === loadSequence && !pageReady.value) {
      messages.value = [];
      failure(e);
    }
  } finally {
    if (sequence === loadSequence) busy.value = false;
  }
}
async function reloadMailbox() {
  const owner=email.value
  const page=load()
  const sequence=loadSequence
  const [,tree]=await Promise.allSettled([page,$fetch<Folder[]>('/api/mail/folders',{retry:0,timeout:20000})])
  if(sequence!==loadSequence||!connected.value||email.value!==owner)return
  if(tree.status==='fulfilled')folders.value=tree.value
  else if(!error.value)error.value='Não foi possível atualizar as pastas. Clique em Atualizar para tentar de novo.'
}
async function connect() {
  busy.value = true;
  error.value = "";
  try {
    const account = await $fetch<{ email: string }>("/api/mail/connect", {
      method: "POST",
      body: { email: email.value, password: password.value },
    });
    password.value = "";
    email.value = account.email;
    await restoreMailPreferences(account.email);
    await accountHub.restore(account.email);
    connected.value = true;
    void dailySummary();
    await reloadMailbox();
  } catch (e) {
    failure(e);
  } finally {
    password.value = "";
    busy.value = false;
  }
}
async function open(message: Message) {
  mobileFoldersOpen.value=false;
  readerMinimized.value=false;
  readerExpanded.value=false;
  if(folder.value==='6'){
    if(composer.value){error.value='Finalize ou feche a mensagem aberta antes de editar outro rascunho.';return}
    const sequence=++messageSequence;
    try{const draft=await $fetch<Message>('/api/mail/draft',{query:{id:message.id},retry:0});if(sequence===messageSequence){composeOrigin=document.activeElement instanceof HTMLElement?document.activeElement:null;composer.value={mode:'new',draft}}}
    catch(e){if(sequence===messageSequence)failure(e)}
    return;
  }
  const threadSequence = ++conversationSequence;
  if (message.conversationId) {
    selected.value=null;conversationMessages.value=[];conversationId.value=message.conversationId;conversationBusy.value=true;
    ++messageSequence;
    try {
      const result=await $fetch<{messages:Message[];more:boolean}>('/api/mail/conversation',{query:{id:message.conversationId}});
      if(threadSequence!==conversationSequence)return;
      conversationMessages.value=result.messages;conversationMore.value=result.more;
    } catch(e) { if(threadSequence===conversationSequence)failure(e) }
    finally {if(threadSequence===conversationSequence)conversationBusy.value=false}
    return;
  }
  conversationMessages.value=[];conversationId.value='';conversationMore.value=false;
  await openConversationMessage(message);
}
async function moreConversation() {
  if(conversationBusy.value||!conversationId.value)return;
  const sequence=conversationSequence;
  conversationBusy.value=true;
  try {
    const result=await $fetch<{messages:Message[];more:boolean}>('/api/mail/conversation',{query:{id:conversationId.value,offset:conversationMessages.value.length}});
    if(sequence===conversationSequence){conversationMessages.value.push(...result.messages);conversationMore.value=result.more}
  }catch(e){if(sequence===conversationSequence)failure(e)}
  finally{if(sequence===conversationSequence)conversationBusy.value=false}
}
async function openConversationMessage(message:Message) {
  const sequence = ++messageSequence, listing=loadSequence, owner=email.value, wasUnread=message.unread;
  selected.value = null;
  error.value = "";
  textMode.value = false;
  try {
    const result = await $fetch<Message>("/api/mail/open", {
      method:'POST',retry:0,
      query: { id: message.id, remote: mailPreferences.value.remoteImages?'1':'0' },
    });
    if (sequence === messageSequence) selected.value=result;
    // A newer click may own the reader even though this successful open still
    // changed the same listing. Never reconcile a previous account or folder.
    // A visibility change keeps this reader open but starts a new listing.
    if ((listing===loadSequence || sequence===messageSequence) && connected.value && email.value===owner)
      void messageOpened(result.id,wasUnread);
  } catch (e) {
    if (sequence === messageSequence) failure(e);
  }
}
async function allowImages() {
  const message = selected.value;
  if (
    !message ||
    !await confirmDialog(
      "Carregar imagens externas pode informar ao remetente seu IP e que voce abriu a mensagem. Permitir apenas para esta visualizacao?",
    )
  )
    return;
  const sequence = ++messageSequence;
  try {
    const result = await $fetch<Message>("/api/mail/message", {
      query: { id: message.id, remote: "1" },
    });
    if (sequence === messageSequence) selected.value = result;
  } catch (e) {
    if (sequence === messageSequence) failure(e);
  }
}
const mailDocument = computed(() => {
  const remote = selected.value?.remoteAllowed ? " https:" : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'${remote}; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; font-src 'none'; form-action 'none'; base-uri 'none'"><style>body{font:14px/1.55 'Segoe UI',sans-serif;color:#242424;background:#fff;margin:24px;overflow-wrap:anywhere}p{margin:0 0 12px}img{max-width:100%;height:auto}table{max-width:100%;border-spacing:0}td,th{vertical-align:top}pre{white-space:pre-wrap;font:13px/1.6 monospace}blockquote{margin:18px 0;padding-left:16px;border-left:2px solid #dce3ec;color:#526174}a{color:#1556cf}@media(max-width:600px){body{margin:16px}}</style></head><body>${selected.value?.html || ""}</body></html>`;
});
async function changeFolder(id: string) {
  if(composer.value){leaveOrigin=document.activeElement as HTMLElement;leaveError.value='';pendingFolder.value=id;return}
  folder.value = id;
  mobileFoldersOpen.value=false;
  offset.value = 0;
  await load();
}
async function paginate(delta: number) {
  offset.value = Math.max(0, offset.value + delta);
  await load();
}
async function disconnect() {
  if(composer.value&&!await confirmDialog('Desconectar e fechar o editor? Salve seu rascunho antes para nao perder alteracoes.'))return;
  try {
    await $fetch("/api/mail/disconnect", { method: "POST" });
    ++loadSequence;
    ++messageSequence;
    composer.value = null;
    connected.value = false;
    accountHub.reset();
    folders.value = [];
    messages.value = [];
    selected.value = null;
  } catch (e) {
    failure(e);
  }
}
onMounted(async () => {
  try {
    const account = await $fetch<{ email: string }>("/api/mail/session");
    email.value = account.email;
    await restoreMailPreferences(account.email);
    await accountHub.restore(account.email);
    connected.value = true;
    dailySummary();
    await reloadMailbox();
  } catch {
    /* A fresh browser session starts disconnected. */
  }
});
const date = (value: number) =>
  value
    ? new Intl.DateTimeFormat("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(value)
    : "";
</script>

<template>
  <UApp :toaster="{position:'bottom-right',max:4,progress:true,label:'Notificações',ui:{viewport:'z-[1000]! bottom-[max(20px,env(safe-area-inset-bottom))]! max-[760px]:bottom-[max(12px,env(safe-area-inset-bottom))]!'}}" :locale="pt_br"><HubToastHost v-if="!sessionExpired" /><HubDialogHost /><div class="shell pb-0!" :class="{'is-login':!connected}" :inert="pendingFolder!==null||!!actionConfirmation||showSignatureSettings||showDaySummary||calendarEditing">
    <div class="workspace min-w-0 hub-workspace" :class="{ 'workspace-docked-compose': activeApp==='mail' && composer && !mailPreferences.windowedMail }">
      <header v-if="connected" class="hub-appbar bg-[linear-gradient(100deg,var(--surface),color-mix(in_srgb,var(--surface)_90%,#398084))]! min-[1001px]:grid! min-[1001px]:grid-cols-[minmax(240px,1fr)_minmax(220px,720px)_minmax(max-content,1fr)]! min-[1001px]:items-center!">
        <div class="flex min-w-0 items-center gap-1.5 min-[761px]:gap-2 min-[1001px]:col-start-1! min-[1001px]:row-start-1!">
          <HubAppLauncher :apps="launcherApps" :external-apps="externalApps" :current="activeApp" @navigate="openHubApp" @open-external="openExternalApp" />
          <span class="hub-logo inline-flex shrink-0 items-center gap-2" aria-label="Hub NTL">
            <img class="brand-light size-7! object-contain" src="/ntl-marca-cinza.png?v=2" alt="" width="28" height="28">
            <img class="brand-dark size-7! object-contain" src="/ntl-marca-branca.png?v=2" alt="" width="28" height="28">
            <span class="hidden text-sm font-semibold text-(--ink) min-[840px]:inline">Hub NTL</span>
          </span>
          <strong class="truncate border-l border-(--line) pl-2 text-sm text-(--ink)">{{currentApp.label}}</strong>
        </div>
        <div v-if="connected&&activeApp==='mail'" class="search-container mx-auto! w-full! min-w-0! min-[1001px]:col-start-2! min-[1001px]:row-start-1!">
          <form
            class="mail-search"
            role="search"
            aria-label="Pesquisar e-mails"
            @submit.prevent="searchMail"
          >
            <UButton color="neutral" variant="ghost"
              class="search-submit"
              :disabled="busy"
              type="submit"
              aria-label="Pesquisar"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10" cy="10" r="6" />
                <path d="m15 15 5 5" />
              </svg></UButton
            ><UInput variant="none" class="min-w-0 flex-1" :ui="{ root: 'min-w-0 flex-1', base: 'w-full min-w-0 border-0! ring-0! shadow-none! text-[var(--ink)] bg-transparent! text-base sm:text-sm' }"
              v-model="searchInput"
              type="search"
              maxlength="200"
              aria-label="Buscar e-mails"
              placeholder="Pesquisar por e-mail, pessoa ou palavra..."
            /><UButton color="neutral" variant="ghost"
              v-if="searchActive || searchInput"
              type="button"
              class="search-clear"
              :disabled="busy"
              aria-label="Limpar busca de e-mails"
              @click="clearMailSearch"
            >
              Limpar</UButton
            ><UButton color="neutral" variant="ghost"
              class="filter-toggle"
              type="button"
              :aria-expanded="showSearchFilters"
              aria-label="Filtros de pesquisa"
              aria-controls="search-filter-panel"
              @click="showSearchFilters = !showSearchFilters"
            >
              <svg viewBox="0 0 24 24">
                <path d="M4 7h16M4 17h16M8 4v6m8 4v6" /></svg
              ><b v-if="filterCount">{{ filterCount }}</b>
            </UButton>
          </form>
          <form
            v-if="showSearchFilters"
            id="search-filter-panel"
            class="search-filter-panel"
            aria-label="Filtros avancados de e-mail"
            @submit.prevent="searchMail"
            @keydown.esc="showSearchFilters = false"
          >
            <div class="filter-panel-heading">
              <div>
                <h2>Encontrar mensagens</h2>
                <p>
                  Combine os filtros na pasta
                  {{ folders.find((f) => f.id === folder)?.name }}.
                </p>
              </div>
              <UButton color="neutral" variant="ghost"
                type="button"
                aria-label="Fechar filtros"
                @click="showSearchFilters = false"
              >
                ×
              </UButton>
            </div>
            <div class="filter-fields min-w-0 [&_label]:min-w-0">
              <label
                >De<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
                  v-model="filters.from"
                  maxlength="200"
                  placeholder="Nome ou e-mail do remetente" /></label
              ><label
                >Para<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
                  v-model="filters.to"
                  maxlength="200"
                  placeholder="Nome ou e-mail do destinatario" /></label
              ><label
                >Assunto<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
                  v-model="filters.subject"
                  maxlength="200"
                  placeholder="Palavras no assunto" /></label
              ><label
                >Contem as palavras<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
                  v-model="filters.content"
                  maxlength="200"
                  placeholder="Pesquisar no conteudo" /></label
              ><label
                >A partir de<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }" v-model="filters.after" type="date" /></label
              ><label
                >Antes de<UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }" v-model="filters.before" type="date"
              /></label>
            </div>
            <div class="filter-options">
              <label
                ><UCheckbox v-model="filters.unread" /> Somente não lidos</label
              ><label
                ><UCheckbox v-model="filters.attachment" /> Com
                anexos</label
              >
            </div>
            <footer>
              <UButton color="neutral" variant="ghost"
                type="button"
                class="reset-filters"
                @click="filters = emptyFilters()"
              >
                Limpar filtros</UButton
              ><UButton color="neutral" variant="ghost" type="submit" class="apply-filters" :disabled="busy">
                Pesquisar mensagens
              </UButton>
            </footer>
          </form>
        </div>
        <div class="account ml-auto! flex! items-center! justify-self-end! gap-2! min-[1001px]:col-start-3! min-[1001px]:row-start-1!">
          <UButton color="primary" variant="soft" type="button" v-if="connected" class="signature-settings-button border-0! bg-(--soft)! px-3! text-(--blue)! hover:brightness-110" aria-label="Meu dia" title="Meu dia" @click="dailySummary(true)"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 5 2 2 5-5"/></svg><span class="hidden min-[480px]:inline">Meu dia</span></UButton>
          <LazyHubNotificationBell v-if="modules.chat&&connected" :key="'notifications:'+email" @open="id=>{chatTarget=id;openHubApp('chat')}" /><HubProfileMenu v-if="connected" :key="email" :account="email" @settings="showSignatureSettings=true" @logout="disconnect" />
        </div>
      </header>
      <p v-if="error && !sessionExpired" class="error" role="alert">{{ error }}</p>
      <LazyHubPst v-if="modules.pst&&activeApp==='pst'" />
      <main v-if="!connected&&activeApp!=='pst'" class="login-area">
        <section class="intro">
          <p class="eyebrow">CORREIO</p>
          <h1>Seu correio.<br />Seu novo espaco.</h1>
          <p>
            Sua caixa postal em um lugar feito para simplificar seu dia.
          </p>
          <ul>
            <li>Mensagens marcadas como lidas ao abrir</li>
            <li>Rascunhos automáticos e envio pelo botão Enviar</li>
            <li>HTML e imagens com controles de privacidade</li>
          </ul>
        </section>
        <form class="connect-card" @submit.prevent="connect">
          <h2>Conectar sua caixa</h2>
          <template v-if="ssoAvailable"><UButton color="neutral" variant="ghost" type="button" class="corporate-signin my-2.5! mt-6! flex! min-h-12! w-full! items-center! justify-center! gap-2.5! rounded-xl! border-0! bg-(--blue)! p-3.5! font-semibold! text-(--bg)! transition-[filter] duration-[180ms] enabled:hover:brightness-[1.08] disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none" :disabled="ssoBusy||busy" @click="startCorporateLogin"><HubActionIcon name="access"/>{{ssoBusy?'Abrindo entrada corporativa…':'Entrar com a conta NTL'}}</UButton><p class="corporate-signin-note text-xs! leading-relaxed! text-(--muted)">Para contas corporativas cadastradas no ID NTL.</p><div class="corporate-signin-divider my-[22px] flex items-center gap-3 text-[11px] text-(--muted) before:h-px before:flex-1 before:bg-(--line) after:h-px after:flex-1 after:bg-(--line)"><span>ou use sua senha do correio</span></div></template>
          <p>
            Entre com o e-mail completo e a senha da sua caixa no Carbonio.
          </p>
          <label for="email">E-mail da caixa postal</label
          ><UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
            id="email"
            v-model="email"
            type="email"
            autocomplete="username"
            required
            maxlength="254"
            placeholder="voce@ntl.com.br"
          /><label for="password">Senha do correio</label
          ><UInput :ui="{ root: 'contents', base: 'w-full min-w-0 text-[var(--ink)] bg-transparent' }"
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            maxlength="1024"
          /><UButton type="submit" class="primary" :loading="busy" :disabled="busy" block>
            {{ busy ? "Conectando..." : "Conectar ao correio" }}
          </UButton>
          <p class="fine">
            A senha e usada na autenticacao e descartada pelo Beta. O token fica
            na memoria do backend, nunca no armazenamento do navegador.
          </p>
        </form>
      </main>
      <div
        v-if="connected && activeApp==='mail' && searchActive"
        class="search-summary"
        role="status"
      >
        <span
          ><strong>Resultados da pesquisa</strong
          ><span v-if="appliedSearch"> · {{ appliedSearch }}</span> ·
          {{ folders.find((f) => f.id === folder)?.name }} ·
          {{ messages.length }} nesta pagina<span v-if="more">
            · Ha mais resultados</span
          ></span
        >
        <div class="applied-filter-chips">
          <span v-if="appliedFilters.from">De: {{ appliedFilters.from }}</span
          ><span v-if="appliedFilters.to">Para: {{ appliedFilters.to }}</span
          ><span v-if="appliedFilters.subject"
            >Assunto: {{ appliedFilters.subject }}</span
          ><span v-if="appliedFilters.content"
            >Conteudo: {{ appliedFilters.content }}</span
          ><span v-if="appliedFilters.after"
            >A partir de: {{ appliedFilters.after }}</span
          ><span v-if="appliedFilters.before"
            >Antes de: {{ appliedFilters.before }}</span
          ><span v-if="appliedFilters.unread">Não lidos</span
          ><span v-if="appliedFilters.attachment">Com anexos</span>
        </div>
        <UButton color="neutral" variant="ghost" type="button" :disabled="busy" @click="clearMailSearch">
          Limpar pesquisa
        </UButton>
      </div>
      <div v-if="connected&&activeApp==='mail'&&!selected&&!conversationId&&!composer" class="mobile-mail-toolbar">
        <UButton color="neutral" variant="ghost" type="button" :aria-expanded="mobileFoldersOpen" aria-controls="mail-folder-navigation" @click="mobileFoldersOpen=!mobileFoldersOpen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg><span>{{folders.find(item=>item.id===folder)?.name||'Pastas'}}</span></UButton>
        <UButton class="mobile-compose" icon="i-lucide-square-pen" @click="startCompose('new')">Escrever</UButton>
      </div>
      <main
        v-if="connected"
        v-show="activeApp==='mail'"
        class="mail relative [--mail-default-folders:254px] [--mail-default-messages:370px] min-[1700px]:[--mail-default-folders:270px] min-[1700px]:[--mail-default-messages:410px] min-[761px]:max-[1100px]:[--mail-default-folders:215px] min-[761px]:max-[1100px]:[--mail-default-messages:260px] min-[1361px]:grid-cols-[var(--mail-folders-width,var(--mail-default-folders))_var(--mail-messages-width,var(--mail-default-messages))_minmax(0,1fr)]! [&>.folders]:min-w-0 [&>.messages]:min-w-0 [&>.reader]:min-w-0 [&.mail-is-resizing]:cursor-col-resize! [&.mail-is-resizing]:select-none! [&.mail-is-resizing_*]:cursor-col-resize! [&.mail-is-resizing_*]:select-none! [&.mail-is-resizing_iframe]:pointer-events-none animate-hub-content-arrive motion-reduce:animate-none"
        :class="{ reading: selected||conversationId, composing:composer&&!mailPreferences.windowedMail, 'search-active': searchActive, 'mobile-folders-open':mobileFoldersOpen, 'notebook-folders-collapsed':notebookFoldersCollapsed, 'mail-windowed':mailPreferences.windowedMail, 'mail-dragging':draggedMessages.length>0 }"
      >
        <MailPaneResizers :account="email" />
        <UButton v-if="mailDrawerBlocking" class="absolute! inset-0! z-20! rounded-none! border-0! bg-black/35! p-0! min-[761px]:hidden!" aria-label="Fechar painel de pastas" @click="mobileFoldersOpen=false" />

        <div v-if="notebookFoldersCollapsed" class="notebook-folder-rail">
          <UButton id="notebook-folders-show" color="neutral" variant="ghost" type="button" icon="i-lucide-panel-left-open" aria-label="Mostrar pastas" title="Mostrar pastas" aria-controls="mail-folder-navigation" :aria-expanded="false" class="min-h-11 min-w-11" @click="toggleNotebookFolders(false)" />
        </div>
        <nav id="mail-folder-navigation" class="folders px-4! py-5! [&_.folder-heading]:px-1! [&_.folder-heading]:mb-1! [&_.folder-search]:mb-4! [&_.folder-search]:rounded-xl! [&_.folder-search]:bg-(--surface)! [&_.folder-search]:px-3! [&_.folder-search]:py-0! [&_.folder-tree]:space-y-1" aria-label="Pastas do correio" @keydown.esc.stop="mobileFoldersOpen=false">
          <div class="mb-2 flex justify-end min-[761px]:hidden"><UButton color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Fechar pastas" class="min-h-11 min-w-11" @click="mobileFoldersOpen=false" /></div>
          <div class="notebook-folder-toggle">
            <UButton id="notebook-folders-hide" color="neutral" variant="ghost" type="button" icon="i-lucide-panel-left-close" aria-label="Recolher pastas" title="Recolher pastas" aria-controls="mail-folder-navigation" :aria-expanded="true" class="min-h-11 min-w-11" @click="toggleNotebookFolders(true)" />
          </div>
          <div v-if="draggedMessages.length" class="mail-drag-hint" role="status">Solte em uma das pastas destacadas para mover.</div>
          <UButton class="new-message-button m-0! mb-4! inline-flex! h-11! min-h-11! w-full! max-w-full! items-center! justify-center! gap-2! rounded-xl! px-3! py-2! text-sm! leading-5!" icon="i-lucide-square-pen" block @click="startCompose('new')">Escrever</UButton>
          <div class="folder-heading min-h-11! py-0! [&_h1]:m-0!">
            <h1>Seu correio</h1>
            <UButton color="neutral" variant="ghost" type="button"
              class="folder-settings"
              :aria-expanded="organizeFolders"
              aria-label="Organizar pastas"
              title="Organizar pastas"
              @click="organizeFolders = !organizeFolders"
            >
              <svg viewBox="0 0 24 24">
                <path d="M4 7h16M4 17h16M8 4v6m8 4v6" />
              </svg>
            </UButton>
          </div>
          <label class="folder-search min-h-11! h-11!"
            ><svg viewBox="0 0 24 24">
              <circle cx="10" cy="10" r="6" />
              <path d="m15 15 5 5" /></svg
            ><UInput :ui="{ root: 'contents', base: 'w-full min-w-0 h-10! min-h-10! py-1! text-sm! text-[var(--ink)] bg-transparent' }"
              v-model="folderSearch"
              aria-label="Buscar pasta"
              placeholder="Buscar pasta..."
          /></label>
          <UModal v-model:open="organizeFolders" :modal="!dialogActive" :dismissible="!dialogActive" title="Gerenciar pastas" description="Organize suas pastas e escolha uma ação para a pasta selecionada." :ui="{overlay:'backdrop-blur-md! bg-black/35!',content:'folder-manager-glass sm:max-w-4xl! max-h-[90dvh]! overflow-hidden! rounded-2xl!',body:'p-0! overflow-y-auto!'}"><template #body><MailFolderManager :folders="folders" @updated="refreshFolderList" /><div class="border-t border-(--line) px-5 py-4"><label class="flex items-center gap-2 text-xs text-(--muted)"><UCheckbox v-model="sortFolders" />Ordenar pastas de A a Z</label></div></template></UModal>
          <div class="folder-tree">
            <section
              v-for="group in folderGroups"
              :key="group.key"
              class="folder-group [&>h2]:flex! [&>h2]:items-center! [&>h2]:gap-2!"
              :aria-label="group.label"
            >
              <h2
                v-if="
                  group.key !== 'main' &&
                  (group.items.length || group.key === 'personal')
                "
              >
                {{ group.label }}
                <UButton v-if="group.key==='personal'" :disabled="!personalParentFolders.length" color="neutral" variant="ghost" :icon="personalFoldersCollapsed?'i-lucide-chevrons-down':'i-lucide-chevrons-up'" :aria-label="personalFoldersCollapsed?'Expandir subpastas pessoais':'Recolher subpastas pessoais'" :title="!personalParentFolders.length?'Nenhuma subpasta para expandir':personalFoldersCollapsed?'Expandir subpastas pessoais':'Recolher subpastas pessoais'" class="ml-auto! inline-flex! size-7! min-h-7! min-w-7! items-center! justify-center! rounded-md! border-0! bg-transparent! p-1! text-(--muted)! shadow-none! hover:bg-(--soft)! [&_.iconify]:size-3.5! max-[760px]:size-9! max-[760px]:min-h-9! max-[760px]:min-w-9!" @click="togglePersonalFolders()" />
              </h2>
              <TransitionGroup
                name="folder-reveal"
                tag="div"
                @before-leave="prepareFolderLeave"
                ><div
                  v-for="item in group.items"
                  :key="item.id"
                  class="folder-row"
                  :data-mail-folder="item.id" @dragover="dragFolderOver($event,item.id)" @dragleave="dropFolder=''" @drop="dropMessages($event,item.id)"
                  :class="{ selected: folder === item.id, 'folder-drop-target':dropFolder===item.id, 'folder-drop-available':canDropMail(item.id) }"
                  :style="{
                    '--depth':
                      item.ancestors.length,
                  }"
                >
                  <UButton color="neutral" variant="ghost" type="button"
                    v-if="hasChildren(item)"
                    class="folder-expand relative! grid! h-10! min-h-10! w-6! min-w-6! shrink-0! place-items-center! rounded-none! border-0! bg-transparent! p-0! text-(--muted)! shadow-none! ring-0! hover:bg-transparent! active:bg-transparent! hover:text-(--ink)! max-[760px]:h-11! max-[760px]:min-h-11! max-[760px]:w-8! max-[760px]:min-w-8!"
                    :aria-label="
                      (collapsedFolders.includes(item.id)
                        ? 'Expandir '
                        : 'Recolher ') + item.name
                    "
                    :aria-expanded="!collapsedFolders.includes(item.id)"
                    @click.stop="toggleFolder(item.id)"
                  >
                    <UIcon name="i-lucide-chevron-right" class="size-3! shrink-0 transition-transform duration-200 motion-reduce:transition-none" :class="{'rotate-90':!collapsedFolders.includes(item.id)}" aria-hidden="true" /></UButton
                  ><UButton color="neutral" variant="ghost" type="button"
                    class="folder-link justify-start"
                    :disabled="busy"
                    :aria-current="folder === item.id ? 'page' : undefined"
                    :title="item.name"
                    @click="changeFolder(item.id)"
                  >
                    <svg viewBox="0 0 24 24">
                      <path :d="folderPaths[folderIcon(item.id)]" /></svg
                    ><span>{{ item.name }}<span v-if="item.ancestors.includes('3')" class="ml-2 text-xs text-(--muted)">· excluída</span></span
                    ><small v-if="item.unread">{{
                      item.unread > 999 ? "999+" : item.unread
                    }}</small></UButton
                  ><UButton color="neutral" variant="ghost" type="button"
                    v-if="organizeFolders || favorites.includes(item.id)"
                    class="folder-star"
                    :aria-label="
                      (favorites.includes(item.id) ? 'Desafixar ' : 'Fixar ') +
                      item.name
                    "
                    :aria-pressed="favorites.includes(item.id)"
                    @click="toggleFavorite(item.id)"
                  >
                    {{ favorites.includes(item.id) ? "★" : "☆" }}
                  </UButton>
                </div></TransitionGroup
              >
              <p
                v-if="group.key === 'personal' && !group.items.length"
                class="folder-empty"
              >
                {{
                  folderSearch
                    ? "Nenhuma pasta encontrada."
                    : "Suas pastas pessoais aparecerao aqui."
                }}
              </p>
            </section>
          </div>
          <MailQuota />

        </nav>
        <section id="mail-message-list" class="messages" :inert="mailDrawerBlocking" aria-label="Lista de mensagens">
          <div class="list-heading">
            <strong>{{
              folders.find((f) => f.id === folder)?.name || "Mensagens"
            }}</strong
            ><div class="list-heading-actions"><UButton color="neutral" variant="ghost" type="button" v-if="!mailPreferences.grouped" class="selection-mode-button" :class="{active:selectionMode}" :aria-pressed="selectionMode" :aria-label="selectionMode?'Sair da seleção de mensagens':'Selecionar mensagens'" :title="selectionMode?'Sair da seleção':'Selecionar mensagens'" :disabled="busy||!messages.length" @click="toggleSelection"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></svg></UButton><UButton color="neutral" variant="ghost" type="button" :disabled="busy" @click="reloadMailbox">Atualizar</UButton></div>
          </div>
          <div v-if="canToggleRead" class="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2 border-b border-(--line) bg-(--soft) px-3 text-xs">
            <span role="status" class="font-semibold">{{ unreadOnly ? 'Só não lidos' : 'Todos os e-mails' }}</span>
            <UButton type="button" variant="link" class="min-h-11 px-1 text-xs" :disabled="busy || actionWorking || resolvingDrop" @click="toggleReadVisibility">
              {{ unreadOnly ? 'Mostrar lidos' : 'Ocultar lidos' }}
            </UButton>
          </div>
          <p v-if="busy" class="empty" role="status">Carregando...</p>
          <Transition name="selection-tools"><div v-if="selectionMode&&!mailPreferences.grouped" class="selection-tools"><div class="selection-summary"><label><UCheckbox aria-label="Selecionar mensagens desta página" :disabled="busy||!messages.length" :model-value="checkedMessages.length>0&&checkedMessages.length<messages.length?'indeterminate':messages.length>0&&checkedMessages.length===messages.length" @update:model-value="checkedMessages=$event===true?messages.map(m=>m.id):[]" /><span aria-live="polite">{{checkedMessages.length?checkedMessages.length+' selecionada(s)':'Selecionar todas'}}</span></label><UButton color="neutral" variant="ghost" type="button" @click="toggleSelection">Cancelar</UButton></div><p v-if="!checkedMessages.length" class="selection-hint">Selecione mensagens para ver as ações.</p><MailMessageActions v-else :ids="checkedMessages" :folders="folders" :source-folder="folder" :disabled="busy" @changed="managedMessages" /></div></Transition>
          <TransitionGroup v-if="!busy" name="mail-row" tag="div" class="mail-rows"
            ><div v-for="message in messages" :key="message.id" class="mail-select-row" :draggable="false" @pointerdown="beginPointerMail($event,message.id)" @dragstart.prevent :class="{'selection-enabled':selectionMode,'is-dragging':draggedMessages.includes(message.id),'is-checked':selectionMode&&checkedMessages.includes(message.id)}"><UCheckbox v-if="selectionMode&&!mailPreferences.grouped" :model-value="checkedMessages.includes(message.id)" :aria-label="'Selecionar mensagem: '+message.subject" @update:model-value="toggleMessageSelection(message.id)" /><UButton color="neutral" variant="ghost" type="button"
              :ui="{ base: 'block w-full min-w-0 text-left whitespace-normal' }"
              class="message"
              :draggable="false"
              :class="{
                current: !selectionMode && (message.conversationId ? conversationId === message.conversationId : selected?.id === message.id),
                unread: message.unread,
              }"
              @click="!suppressMailClick&&(selectionMode?toggleMessageSelection(message.id):open(message))"
            >
              <span class="message-top"
                ><strong>{{ mailCorrespondent(message,folder) }}</strong
                ><time>{{ date(message.date) }}</time></span
              ><b><span v-if="message.flagged" class="mail-favorite-star" role="img" aria-label="Mensagem favorita" title="Mensagem favorita">★</span>{{ message.subject }} <small v-if="message.count && message.count > 1" class="conversation-count">{{ message.count }} mensagens</small></b
              ><span class="snippet">{{ message.snippet }}</span>
            </UButton><MailRowActions v-if="!selectionMode" :flagged="message.flagged" :unread="message.unread" :grouped="!!message.conversationId" :disabled="actionWorking||resolvingDrop" @action="quickRowAction($event,message)" /></div>
            <p v-if="!messages.length" key="empty" class="empty">
              {{ unreadOnly && pageReady && !offset ? 'Nenhum e-mail não lido.' : 'Nenhuma mensagem nesta página.' }}
            </p></TransitionGroup
          >
          <nav class="pagination" aria-label="Paginação do correio">
            <span class="min-w-0 grow" role="status">{{busy?'Carregando…':pageReady?pageSummary:'Lista indisponível'}}</span>
            <UButton color="neutral" variant="ghost" type="button" icon="i-lucide-chevron-left" aria-label="Página anterior" title="Página anterior" :disabled="busy || offset === 0" @click="paginate(-30)" />
            <UButton color="neutral" variant="ghost" type="button" icon="i-lucide-chevron-right" aria-label="Próxima página" title="Próxima página" :disabled="busy || !more" @click="paginate(30)" />
          </nav>
        </section>
        <article :inert="mailDrawerBlocking" class="reader" :class="{composing:composer&&!mailPreferences.windowedMail,'reader-window':mailPreferences.windowedMail&&!composer&&(selected||conversationId),'reader-minimized':mailPreferences.windowedMail&&readerMinimized,'reader-expanded':mailPreferences.windowedMail&&readerExpanded}">
          <div id="mail-composer-dock" v-show="composer&&!mailPreferences.windowedMail"></div>
          <div v-if="mailPreferences.windowedMail&&!composer&&(selected||conversationId)" class="composer-heading reader-heading"><UButton color="neutral" variant="ghost" type="button" class="composer-heading-title" @click="mailPreferences.windowedMail&&(readerMinimized=!readerMinimized)">Mensagem<small v-if="readerMinimized&&mailPreferences.windowedMail">{{selected?.subject||conversationMessages[0]?.subject}}</small></UButton><div><UButton color="neutral" variant="ghost" type="button" v-if="mailPreferences.windowedMail" @click="readerMinimized=!readerMinimized" :aria-label="readerMinimized?'Restaurar mensagem':'Minimizar mensagem'">{{readerMinimized?'+':'−'}}</UButton><UButton color="neutral" variant="ghost" type="button" v-if="mailPreferences.windowedMail" @click="readerExpanded=!readerExpanded;readerMinimized=false" :aria-label="readerExpanded?'Reduzir mensagem':'Expandir mensagem'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></UButton><UButton color="neutral" variant="ghost" type="button" @click="closeReader" aria-label="Fechar mensagem">×</UButton></div></div>
          <div :key="selected?.id||conversationId||'empty'" class="reader-content bg-(--surface) px-7! py-6! max-[1360px]:p-[22px]! max-[760px]:p-4! [&>h2]:mt-0! [&>h2]:mb-4! [&>h2]:shrink-0 [&>h2]:text-[22px]! [&>h2]:leading-[1.35]! [&>h2]:tracking-[-.45px] [&>h2]:[overflow-wrap:anywhere] max-[1360px]:[&>h2]:mt-2! max-[1360px]:[&>h2]:mb-[18px]! max-[1360px]:[&>h2]:text-[clamp(21px,2.1vw,28px)]! [&>.fine]:mt-3.5 [&>.fine]:text-[10px] [&>.fine]:leading-relaxed [&>.fine]:opacity-70" v-show="!mailPreferences.windowedMail||!readerMinimized">
          <UButton color="neutral" variant="ghost" type="button" v-if="selected||conversationId" class="reader-back" @click="closeReader"><span aria-hidden="true">←</span> Voltar para mensagens</UButton>
          <MailConversation v-if="conversationId" :show-close="!mailPreferences.windowedMail" @close="closeReader" :key="conversationId" :messages="conversationMessages" :folders="folders" :source-folder="folder" :busy="conversationBusy" :more="conversationMore" @read="messageOpened" @changed="managedMessages" @more="moreConversation" @compose="(mode, message) => { selected = message as Message; startCompose(mode) }" />
          <template v-else-if="selected">
            <div class="mb-2 flex min-w-0 items-start justify-between gap-2">
              <h2 class="m-0! min-w-0 text-[clamp(1.125rem,1.45vw,1.25rem)]! leading-snug! font-semibold tracking-tight [overflow-wrap:anywhere]">{{ selected.subject || '(Sem assunto)' }}</h2>
              <UButton v-if="!mailPreferences.windowedMail" type="button" color="neutral" variant="ghost" icon="i-lucide-x" class="hidden min-[1001px]:inline-flex size-11 shrink-0 justify-center" aria-label="Fechar mensagem" title="Fechar mensagem" @click="closeReader" />
            </div>
            <div class="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-(--line) pb-1.5">
              <UButton type="button" variant="ghost" color="neutral" class="group flex min-h-11 min-w-0 max-w-full flex-1 items-center gap-2 rounded-md text-left text-(--ink) focus-visible:outline-2 focus-visible:outline-(--blue)" :aria-expanded="showMessageDetails" aria-controls="message-details" :title="showMessageDetails?'Ocultar detalhes':'Exibir remetente e destinatários'" @click="showMessageDetails=!showMessageDetails">
                <span class="grid size-8 shrink-0 place-items-center rounded-full bg-(--soft) text-[11px] font-semibold text-(--blue)" aria-hidden="true">{{ selected.sender.slice(0,2).toUpperCase() }}</span>
                <span class="grid min-w-0 text-xs"><strong class="truncate text-sm">{{ displayPersonName(selected.sender) }}</strong><span class="truncate text-(--muted)">{{ selected.from?.[0]?.address || selected.sender }} · {{ date(selected.date) }}</span></span>
                <UIcon name="i-lucide-chevron-down" class="size-4 shrink-0 text-(--muted)" :class="{'rotate-180':showMessageDetails}" aria-hidden="true" />
              </UButton>
              <MailMessageActions reader :key="selected.id" :ids="[selected.id]" :folders="folders" :source-folder="folder" :disabled="busy||actionWorking" @changed="managedMessages">
                <MailReplyShortcuts @compose="startCompose" />
              </MailMessageActions>
            </div>
            <Transition name="message-details">
              <section v-if="showMessageDetails" id="message-details" class="message-details mb-[18px] text-xs" aria-label="Detalhes da mensagem"><dl><dt>De</dt><dd>{{ addressLabel(selected.from) || displayPersonName(selected.sender) }}</dd><dt>Para</dt><dd>{{ addressLabel(selected.to) || 'Nao informado' }}</dd><template v-if="selected.cc?.length"><dt>Cc</dt><dd>{{ addressLabel(selected.cc) }}</dd></template><template v-if="selected.replyTo?.length"><dt>Responder para</dt><dd>{{ addressLabel(selected.replyTo) }}</dd></template><dt>Data</dt><dd>{{ date(selected.date) }}</dd><dt>Tamanho</dt><dd>{{ byteSize(selected.size) }}</dd><dt>Pasta</dt><dd>{{ folders.find(f => f.id === folder)?.name }}</dd><template v-if="selected.messageId"><dt>ID da mensagem</dt><dd>{{ selected.messageId }}</dd></template></dl><p>Mensagem marcada como lida ao abrir.</p></section>
            </Transition>
            <section v-if="selected.attachments?.length" class="attachments mb-[18px]" aria-label="Anexos da mensagem"><div class="attachment-heading mb-2"><h3>Anexos <span>{{ selected.attachments.length }}</span></h3><small>Baixe apenas arquivos de remetentes confiaveis.</small></div><div class="attachment-grid grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),340px))]! justify-start! gap-1.5!"><article v-for="file in selected.attachments" :key="file.part" class="attachment-card grid! min-h-12! min-w-0 grid-cols-[26px_minmax(0,1fr)_auto]! items-center! gap-[9px]! rounded-lg! px-[9px]! py-[7px]!"><span class="attachment-icon h-[30px]! w-[26px]! rounded-md! [&_svg]:size-[17px]!"><svg viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5z M15 3v5h4 M8 13h8 M8 17h5"/></svg></span><div class="attachment-description min-w-0 [&_strong]:text-[11px]! [&_small]:mt-[3px]! [&_small]:text-[10px]!"><strong :title="file.name">{{ file.name }}</strong><small>{{ byteSize(file.size) }} · {{ file.type.split('/')[1] }}<span v-if="file.inline"> · Incorporado</span></small></div><div class="attachment-actions ml-auto! w-auto! shrink-0 gap-[9px]! pl-0! [&_button]:whitespace-nowrap [&_button]:text-[10px]! [&_a]:whitespace-nowrap [&_a]:text-[10px]!"><UButton color="neutral" variant="ghost" type="button" v-if="canPreview(file)" @click="previewAttachment(file)" :aria-label="'Visualizar ' + file.name">Visualizar</UButton><UButton color="neutral" variant="ghost" v-if="file.size <= 25_000_000" type="button" :disabled="downloading" @click="downloadAttachment(attachmentUrl(file),file.name)" :aria-label="'Baixar ' + file.name">Baixar<svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5"/></svg></UButton><small v-else>Acima do limite de 25 MB</small></div></article></div></section>
            <MailInviteCard v-if="selected.calendarInvite" :key="selected.id" :message-id="selected.id" />
            <div class="reading-tools mb-3! shrink-0 text-[11px]! [&_button]:border-0! [&_button]:bg-transparent! [&_button]:px-0! [&_button]:py-1! [&_button]:text-[11px]! [&_button]:text-(--muted)! [&_button:hover]:text-(--blue)!">
              <UButton color="neutral" variant="ghost" type="button" v-if="selected.html" @click="textMode = !textMode">
                {{
                  textMode ? "Ver mensagem formatada" : "Ver texto simples"
                }}</UButton
              ><span v-if="selected.blockedImages && !selected.remoteAllowed"
                >Imagens externas bloqueadas por privacidade.</span
              ><UButton color="neutral" variant="ghost" type="button"
                v-if="selected.blockedImages && !selected.remoteAllowed"
                @click="allowImages"
              >
                Carregar imagens externas
              </UButton>
            </div>
            <p v-if="selected.bodyWarning" role="alert" class="compose-error">{{selected.bodyWarning}}</p><MailBody :key="selected.id" :html="selected.html" :text="selected.text" :plain="textMode" :remote-allowed="selected.remoteAllowed" /></template
          >
          <div v-else class="reader-empty">
            <span class="empty-icon">↗</span>
            <h2>Seu correio, com mais espaco.</h2>
            <p>
              Selecione uma mensagem para ler.<br />Ao abrir, ela será marcada como lida.
            </p>
          </div>
          </div>
        </article>
      </main>
      <p v-if="connected && externalOpening" class="p-4 text-center text-sm text-(--muted)" role="status">Abrindo aplicativo…</p>
      <LazyHubExternalWorkspace v-if="connected && externalApp" :key="externalApp.id" :app="externalApp" />
      <HubCalendar v-if="connected&&activeApp==='calendar'" @lock="calendarEditing=$event" />
      <LazyHubFiles v-if="modules.files&&connected&&activeApp==='files'" :key="'files:'+email" />
      <LazyHubChat v-if="modules.chat&&connected" v-show="activeApp==='chat'" :key="'chat:'+email" :active="activeApp==='chat'" :target-room="chatTarget" @opened="chatTarget=''" />
      <LazyHubChatCalls v-if="modules.calls&&connected" :key="'calls:'+email" />
      <KeepAlive v-if="connected"><HubContacts v-if="activeApp==='contacts'" :key="email" /></KeepAlive>
      <MailSentFlight v-if="sentFlight" :key="sentFlight" @done="sentFlight=0" />
      <p v-if="actionNotice&&activeApp==='mail'" class="mail-action-notice" role="status">{{actionNotice}}<UButton color="neutral" variant="ghost" type="button" @click="actionNotice=''" aria-label="Fechar aviso">×</UButton></p>
      <Teleport v-if="composer && connected" defer :to="mailPreferences.windowedMail?'body':'#mail-composer-dock'"><Transition name="compose-window"><MailComposer ref="composerHandle" :app-hidden="activeApp!=='mail'" :navigation-pending="pendingFolder!==null || sessionExpired" v-if="composer && connected" :docked="!mailPreferences.windowedMail" :account="email" :mode="composer.mode" :original="composer.original" :draft="composer.draft" @close="closeComposer" @saved="composerSaved" @sent="composerSent" /></Transition></Teleport>
      <Teleport to="body"><Transition name="attachment-preview"><div v-if="pendingFolder!==null" class="leave-draft-overlay" @keydown="leaveKeys" @click.self="cancelFolderChange"><section ref="leaveDialog" class="leave-draft-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-draft-title" aria-describedby="leave-draft-description" :aria-busy="savingToLeave"><span class="leave-draft-symbol" aria-hidden="true">↗</span><h2 id="leave-draft-title">Salvar e sair do rascunho?</h2><p id="leave-draft-description">Para abrir {{folders.find(f=>f.id===pendingFolder)?.name||'outra pasta'}}, podemos salvar sua mensagem em Rascunhos e fechar o editor. Nenhum e-mail será enviado.</p><p v-if="leaveError" role="alert">{{leaveError}}</p><footer><UButton color="neutral" variant="ghost" type="button" :disabled="savingToLeave" @click="cancelFolderChange">Continuar escrevendo</UButton><UButton color="neutral" variant="ghost" type="button" class="leave-draft-save" :disabled="savingToLeave" @click="saveAndChangeFolder">{{savingToLeave?'Salvando...':'Salvar e sair'}}</UButton></footer></section></div></Transition></Teleport>
      <Teleport to="body"><MailActionConfirm v-if="actionConfirmation" v-bind="actionConfirmation" @answer="answerActionConfirmation" /></Teleport>
      <Teleport to="body"><HubDaySummary :initial-data="daySummaryData" v-if="connected&&showDaySummary" @close="showDaySummary=false" @calendar="showDaySummary=false;openHubApp('calendar')" /></Teleport>
      <HubSessionExpired v-if="sessionExpired" />
      <HubReminders v-if="connected && !sessionExpired" :key="email" :account="email" @open-calendar="openHubApp('calendar')" />
      <HubSettings v-if="showSignatureSettings && connected" @close="showSignatureSettings=false" @calendar-imported="calendarImportRevision++" />
      <Teleport to="body"><Transition name="attachment-preview"><div v-if="previewFile" class="attachment-overlay" @click.self="closePreview" @keydown="previewKeydown"><section ref="previewDialog" class="attachment-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="attachment-preview-title"><header><div><h2 id="attachment-preview-title">{{ previewFile.name }}</h2><p>{{ byteSize(previewFile.size) }} · Visualizacao protegida</p></div><UButton color="neutral" variant="ghost" type="button" @click="closePreview" aria-label="Fechar visualizacao">×</UButton></header><div class="attachment-preview-body"><p v-if="previewError" class="preview-status" role="alert">{{ previewError }}</p><p v-else-if="previewLoading" class="preview-status" role="status">Carregando anexo...</p><pre v-if="previewFile.type === 'text/plain' && !previewLoading && !previewError">{{ previewText }}</pre><img v-if="previewFile.type.startsWith('image/') && !previewError" :key="previewFile.part" :src="attachmentUrl(previewFile, true)" :alt="previewFile.name" @load="previewLoading = false" @error="previewLoading = false; previewError = 'Nao foi possivel visualizar esta imagem.'"></div><footer><span>PDFs, documentos e demais formatos estao disponiveis para download.</span><UButton color="neutral" variant="ghost" type="button" :disabled="downloading" @click="downloadAttachment(attachmentUrl(previewFile),previewFile.name)">Baixar arquivo</UButton></footer></section></div></Transition></Teleport>
    </div>
  </div><Teleport to="body"><div v-if="pointerMail?.active" class="pointer-events-none fixed inset-0 z-[2000] cursor-grabbing" aria-hidden="true"><div class="absolute flex max-w-80 items-center gap-3 rounded-xl border border-(--line) bg-(--surface) px-4 py-3 text-sm font-semibold text-(--ink) shadow-2xl" :style="{left:pointerMail.x+16+'px',top:pointerMail.y+16+'px'}"><UIcon name="i-lucide-mails" class="size-5 shrink-0 text-(--blue)"/><span class="truncate">{{draggedMessages.length>1?draggedMessages.length+' mensagens':pointerMail.subject}}</span></div></div></Teleport></UApp>
</template>
