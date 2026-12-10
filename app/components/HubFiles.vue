<script setup lang="ts">
import {filesTestShare,editableFile,fileRelativePath,fileActionLabels,type StorageEntry,type FileAuditEntry} from '~~/shared/files'
const {confirm:confirmDialog}=useHubDialog()
const localSpace=ref(true),localView=ref('all')
const libraryViews=[{id:'all',name:'Todos os arquivos',icon:'folder'},{id:'personal',name:'Meus arquivos',icon:'person'},{id:'recent',name:'Recentes',icon:'restore'},{id:'favorites',name:'Favoritos',icon:'star'},{id:'received',name:'Compartilhados comigo',icon:'access'},{id:'shared',name:'Compartilhados por mim',icon:'access'},{id:'chat',name:'Anexos do chat',icon:'chat'},{id:'trash',name:'Lixeira',icon:'trash'}]
const permissionPath=ref<string|null>(null),folderAccess=ref({read:false,write:false,manage:false})
const conflictDialog=ref<HTMLDialogElement|null>(null),nameConflict=ref(false)
function showNameConflict(){
  nameConflict.value=true
  const toast=useHubToastInstance
  toast.items.value=toast.items.value.filter(item=>!item.message.includes('Já existe um item')&&!item.message.includes('Já existe um arquivo'))
  conflictDialog.value?.showModal()
}
function dismissNameConflict(){
  nameConflict.value=false;conflictDialog.value?.close()
  nextTick(()=>{if(editor.value?.open){const input=editor.value.querySelector('input');input?.focus();input?.select()}})
}
const useHubToastInstance=useHubToast()
const writing=ref(false),writeUncertain=ref(false),writeNotice=ref(''),fileInput=ref<HTMLInputElement|null>(null)
const editor=ref<HTMLDialogElement|null>(null),formMode=ref<'folder'|'file'|'edit'|'rename'>('folder'),formName=ref(''),formContent=ref(''),formPath=ref(''),formVersion=ref(''),formError=ref('')
const discardDialog=ref<HTMLDialogElement|null>(null),editorInitial=ref('')
const editorSnapshot=()=>JSON.stringify([formMode.value,formName.value,formMode.value==='edit'||formMode.value==='file'?formContent.value:''])
const editorDirty=computed(()=>editorSnapshot()!==editorInitial.value)
const contentBytes=computed(()=>new TextEncoder().encode(formContent.value).length)
const contentLines=computed(()=>formContent.value.split('\n').length)
const editorCanSave=computed(()=>!writing.value&&!writeUncertain.value&&(formMode.value==='edit'||!!formName.value.trim())&&(!['file','edit'].includes(formMode.value)||contentBytes.value<=1_000_000)&&(!['rename','edit'].includes(formMode.value)||editorDirty.value))
async function openEditor(){editorInitial.value=editorSnapshot();await nextTick();editor.value?.showModal();if(formMode.value==='edit')editor.value?.querySelector('textarea')?.focus()}
function requestEditorClose(){if(writing.value)return;if(editorDirty.value){discardDialog.value?.showModal();return}editor.value?.close()}
function discardEditor(){discardDialog.value?.close();editor.value?.close()}
function editorKeys(event:KeyboardEvent){if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){event.preventDefault();if(editorCanSave.value)void saveForm()}}
function protectEditor(event:BeforeUnloadEvent){if(editor.value?.open&&editorDirty.value){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',protectEditor))
onBeforeUnmount(()=>window.removeEventListener('beforeunload',protectEditor))
const parentFolder=computed(()=>path.value.split('/').slice(0,-1).join('/'))
function goBack(){if(path.value&&!loading.value&&!writing.value)void load(parentFolder.value)}
const recordMode=ref<'trash'|'version'|null>(null),records=ref<{id:string;path:string;actor:string;created:string;expires?:string}[]>([]),recordPath=ref(''),recordsBusy=ref(false)
const moveDialog=ref<HTMLDialogElement|null>(null),moveSource=ref<StorageEntry|null>(null),moveFolder=ref(''),moveFolders=ref<StorageEntry[]>([]),moveBusy=ref(false),moveError=ref(''),dragSource=ref<StorageEntry|null>(null),dropTarget=ref('')
async function browseMove(folder:string){moveBusy.value=true;moveError.value='';try{const data=await $fetch<{entries:StorageEntry[];truncated:boolean}>('/api/files',{query:{path:folder},retry:0});moveFolder.value=folder;moveFolders.value=data.entries.filter(item=>item.kind==='folder');if(data.truncated)moveError.value='Lista limitada a 500 itens. Abra a pasta de destino disponível.'}catch(e:any){moveError.value=e?.data?.statusMessage||'Não foi possível listar as pastas.'}finally{moveBusy.value=false}}
async function openMove(item:StorageEntry){if(blocked.value)return;moveSource.value=item;selected.value=null;moveDialog.value?.showModal();await browseMove(path.value)}
async function moveFile(item:StorageEntry,folder:string){if(blocked.value)return;const parent=item.path.split('/').slice(0,-1).join('/');if(parent===folder){fileToast.show('O arquivo já está nesta pasta.');return}if(await mutate('move',item.path,{destination:folder})){moveDialog.value?.close();await load()}}
function startFileDrag(event:DragEvent,item:StorageEntry){if(blocked.value||item.kind!=='file'){event.preventDefault();return}dragSource.value=item;event.dataTransfer?.setData('application/x-beta-file',item.path);if(event.dataTransfer)event.dataTransfer.effectAllowed='move'}
function folderOver(event:DragEvent,folder:string){if(blocked.value)return;if(dragSource.value||fileDrag(event)){event.preventDefault();event.stopPropagation();dropTarget.value=folder;if(event.dataTransfer)event.dataTransfer.dropEffect=dragSource.value?'move':'copy'}}
async function folderDrop(event:DragEvent,folder:string){if(!dragSource.value&&!fileDrag(event))return;event.preventDefault();event.stopPropagation();dropTarget.value='';dragDepth.value=0;if(blocked.value)return;const item=dragSource.value;dragSource.value=null;if(item){await moveFile(item,folder);return}if(Array.from(event.dataTransfer?.items||[]).some(item=>item.webkitGetAsEntry?.()?.isDirectory)){error.value='Envie os arquivos, não a pasta inteira.';return}await uploadFiles(Array.from(event.dataTransfer?.files||[]),folder)}
const recordsReady=ref(false),listingReady=ref(false),listingSkeleton=ref(false)
let recordsSequence=0
const canPurge=ref(false)
const blocked=computed(()=>loading.value||writing.value||writeUncertain.value||!folderAccess.value.write)
const dragDepth=ref(0),uploadProgress=ref('')
function fileDrag(event:DragEvent){return Array.from(event.dataTransfer?.types||[]).includes('Files')}
function dragEnter(event:DragEvent){if(localSpace.value)return;if(!fileDrag(event))return;event.preventDefault();if(!blocked.value&&!editor.value?.open)dragDepth.value++}
function dragOver(event:DragEvent){if(localSpace.value)return;if(!fileDrag(event))return;event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect=blocked.value||editor.value?.open?'none':'copy'}
function dragLeave(event:DragEvent){if(fileDrag(event))dragDepth.value=Math.max(0,dragDepth.value-1)}
async function dropFiles(event:DragEvent){
  if(localSpace.value)return
  if(!fileDrag(event))return
  event.preventDefault();dragDepth.value=0
  if(blocked.value||editor.value?.open)return
  if(Array.from(event.dataTransfer?.items||[]).some(item=>item.webkitGetAsEntry?.()?.isDirectory)){error.value='Envie os arquivos da pasta. Para organizar, use Nova pasta primeiro.';return}
  await uploadFiles(Array.from(event.dataTransfer?.files||[]))
}
const childPath=(name:string)=>path.value?path.value+'/'+name:name
function newItem(mode:'folder'|'file'){if(blocked.value)return;error.value='';formMode.value=mode;formName.value=mode==='file'?'Novo arquivo.txt':'';formContent.value='';formError.value='';void openEditor()}
async function mutate(action:string,target:string,extra:Record<string,unknown>={}){
  writing.value=true;writeNotice.value=''
  try{await $fetch('/api/files/actions',{method:'POST',retry:0,timeout:30000,body:{requestId:crypto.randomUUID(),confirmed:true,action,path:target,...extra}});writeNotice.value='Alteração salva no storage.';return true}
  catch(e:any){
    const message=e?.data?.statusMessage||'Resultado não confirmado. Atualize a pasta e confira o histórico antes de repetir.'
    writeUncertain.value=!e?.statusCode||e.statusCode>=500||e.statusCode===422
    if(e?.statusCode===409&&message.includes('Já existe um item')){error.value='';formError.value='';showNameConflict();return false}
    error.value=message;return false
  }
  finally{writing.value=false}
}
function renameItem(item:StorageEntry){if(blocked.value)return;formMode.value='rename';formName.value=item.name;formPath.value=item.path;formError.value='';error.value='';void openEditor()}
async function saveForm(){
  if(!editorCanSave.value)return
  if(formMode.value!=='edit'){try{const name=fileRelativePath(formName.value.trim());if(!name||name.includes('/'))throw new Error()}catch{formError.value='Use apenas um nome, sem barras ou caracteres reservados.';return}}
  const target=(formMode.value==='edit'||formMode.value==='rename')?formPath.value:childPath(formName.value.trim())
  if(!formName.value.trim()&&formMode.value!=='edit'){formError.value='Informe um nome.';return}
  const ok=await mutate(formMode.value==='rename'?'rename':formMode.value==='folder'?'create_folder':formMode.value==='file'?'create_file':'edit',target,{content:formContent.value,version:formVersion.value,newName:formName.value.trim()})
  if(ok){editor.value?.close();await load()}else if(!nameConflict.value)formError.value=error.value
}
async function editFile(item:StorageEntry){
  if(blocked.value)return
  writing.value=true
  try{const data=await $fetch<{content:string;version:string}>('/api/files/text',{query:{path:item.path},retry:0,timeout:20000});formMode.value='edit';formPath.value=item.path;formName.value=item.name;formContent.value=data.content;formVersion.value=data.version;formError.value='';void openEditor()}
  catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível abrir o editor de texto.'}
  finally{writing.value=false}
}
async function removeItem(item:StorageEntry){
  if(blocked.value||!await confirmDialog(`Mover “${item.name}” para a lixeira? ${item.kind==='folder'?'A pasta e seu conteúdo serão preservados para restauração.':'Você poderá restaurar este arquivo depois.'}`,{title:'Excluir '+(item.kind==='folder'?'pasta':'arquivo')+'?',confirmLabel:'Mover para a lixeira',cancelLabel:'Cancelar'}))return
  if(await mutate('trash',item.path))await load()
}
async function upload(event:Event){
  const input=event.target as HTMLInputElement,files=Array.from(input.files||[]);input.value=''
  await uploadFiles(files)
}
async function uploadFiles(files:File[],targetFolder=path.value){
  if(!files.length||blocked.value)return
  if(files.length>50){error.value='Envie até 50 arquivos por vez.';return}
  const folder=targetFolder,names=new Set<string>()
  for(const file of files){
    try{fileRelativePath(file.name);if(file.name.includes('/'))throw new Error()}
    catch{error.value=`Nome de arquivo inválido: ${file.name}`;return}
    if(file.size>25_000_000){error.value=`${file.name}: o limite por arquivo é de 25 MB.`;return}
    const name=file.name.toLocaleLowerCase('pt-BR')
    if(names.has(name)||(folder===path.value&&entries.value.some(item=>item.name.toLocaleLowerCase('pt-BR')===name))){error.value='';showNameConflict();return}
    names.add(name)
  }
  writing.value=true;error.value='';writeNotice.value=''
  let sent=0,failure='',uncertain=false
  try{
    for(const file of files){
      uploadProgress.value=`Enviando ${sent+1} de ${files.length}: ${file.name}`
      try{await $fetch('/api/files/upload',{method:'POST',query:{path:folder?folder+'/'+file.name:file.name},headers:{'Content-Type':'application/octet-stream','X-File-Operation-Id':crypto.randomUUID()},body:file,retry:0,timeout:30000});sent++}
      catch(e:any){uncertain=!e?.statusCode||e.statusCode>=500||e.statusCode===422;failure=`${file.name}: ${e?.data?.statusMessage||'Upload não confirmado. Atualize a pasta antes de repetir.'}`;break}
    }
    await load(folder)
    if(sent)writeNotice.value=`${sent} de ${files.length} arquivo(s) enviado(s).`
    if(failure){if(failure.includes('Já existe um item'))showNameConflict();else error.value=failure;writeUncertain.value=uncertain}
  }finally{writing.value=false;uploadProgress.value=''}
}
async function loadRecords(mode:'trash'|'version',target=''){
  const id=++recordsSequence
  if(recordMode.value!==mode||recordPath.value!==target){recordsReady.value=false;records.value=[]}
  recordMode.value=mode;recordPath.value=target;recordsBusy.value=true
  try{
    const data=await $fetch<{records:typeof records.value;canPurge:boolean}>('/api/files/records',{query:{kind:mode,path:target},retry:0,timeout:20000})
    if(id!==recordsSequence||recordMode.value!==mode||recordPath.value!==target)return
    canPurge.value=data.canPurge
    let nextRecords=data.records
    if(mode==='trash'&&data.canPurge){const cleanup=await $fetch<{removed:number}>('/api/files/cleanup',{method:'POST',retry:0,timeout:30000});if(cleanup.removed)nextRecords=(await $fetch<{records:typeof records.value}>('/api/files/records',{query:{kind:mode},retry:0,timeout:20000})).records}
    if(id!==recordsSequence||recordMode.value!==mode||recordPath.value!==target)return
    records.value=nextRecords;recordsReady.value=true
  }
  catch(e:any){if(id===recordsSequence)error.value=e?.data?.statusMessage||'Não foi possível consultar os itens preservados.'}
  finally{if(id===recordsSequence)recordsBusy.value=false}
}
async function purgeRecord(item:typeof records.value[number]){
  if(blocked.value||!canPurge.value||!await confirmDialog(`Excluir definitivamente “${item.path}”? O conteúdo será apagado do storage e não poderá ser restaurado pela lixeira.`,{title:'Excluir definitivamente?',confirmLabel:'Excluir definitivamente',cancelLabel:'Cancelar'}))return
  if(await mutate('purge',item.path,{id:item.id})){await load();await loadRecords('trash')}
}
async function restoreRecord(item:typeof records.value[number]){
  if(blocked.value||!await confirmDialog(`Restaurar “${item.path}”? ${recordMode.value==='version'?'O conteúdo atual também será preservado como versão anterior.':'Um item existente com o mesmo nome não será substituído.'}`,{title:'Restaurar item?',confirmLabel:'Restaurar',cancelLabel:'Cancelar'}))return
  let version=''
  if(recordMode.value==='version'){try{version=(await $fetch<{version:string}>('/api/files/text',{query:{path:item.path},retry:0})).version}catch{error.value='Reabra o arquivo antes de restaurar uma versão.';return}}
  if(await mutate(recordMode.value==='trash'?'restore':'restore_version',item.path,{id:item.id,version})){await load();if(recordMode.value)await loadRecords(recordMode.value,recordPath.value)}
}
const entries=ref<StorageEntry[]>([]),path=ref(''),query=ref(''),loading=ref(false),error=ref(''),truncated=ref(false)
const selected=ref<StorageEntry|null>(null),showHistory=ref(false),history=ref<FileAuditEntry[]>([]),historyBusy=ref(false),historyError=ref('')
let sequence=0
const filtered=computed(()=>entries.value.filter(item=>item.name.toLocaleLowerCase('pt-BR').includes(query.value.toLocaleLowerCase('pt-BR'))))
const crumbs=computed(()=>path.value.split('/').filter(Boolean).map((name,index,parts)=>({name,path:parts.slice(0,index+1).join('/')})))
const size=(bytes:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(bytes>=1e6?bytes/1e6:bytes>=1e3?bytes/1e3:bytes)+(bytes>=1e6?' MB':bytes>=1e3?' KB':' B')
const date=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value))
async function load(next=path.value){
  const id=++sequence;listingSkeleton.value=!listingReady.value||next!==path.value;loading.value=true;error.value=''
  try{
    const data=await $fetch<{entries:StorageEntry[];path:string;truncated:boolean;access:{read:boolean;write:boolean;manage:boolean}}>('/api/files',{query:{path:next},retry:0,timeout:20000})
    if(id!==sequence)return
    folderAccess.value=data.access;listingReady.value=true;entries.value=data.entries;path.value=data.path;truncated.value=data.truncated;query.value='';selected.value=null;writeUncertain.value=false
    if(showHistory.value)void loadHistory()
  }catch(e:any){if(id===sequence)error.value=e?.data?.statusMessage||'Não foi possível consultar seus arquivos.'}
  finally{if(id===sequence)loading.value=false}
}
async function loadHistory(){
  historyBusy.value=true;historyError.value=''
  try{history.value=(await $fetch<{events:FileAuditEntry[]}>('/api/files/history',{retry:0,timeout:10000})).events}
  catch{historyError.value='Não foi possível carregar o histórico.'}
  finally{historyBusy.value=false}
}
function toggleHistory(){showHistory.value=!showHistory.value;if(showHistory.value)void loadHistory()}
const detailsPanel=ref<HTMLElement|null>(null)
let detailsOrigin:HTMLElement|null=null
function closeDetails(){selected.value=null;if(detailsOrigin?.isConnected)detailsOrigin.focus()}
async function choose(item:StorageEntry){if(loading.value||writing.value)return;if(item.kind==='folder'){void load(item.path);return}detailsOrigin=document.activeElement as HTMLElement;selected.value=item;await nextTick();detailsPanel.value?.focus()}
const downloadUrl=(item:StorageEntry)=>'/api/files/download?path='+encodeURIComponent(item.path)
onMounted(()=>{if(!localSpace.value)void load()})
watch(localSpace,local=>{if(!local&&!listingReady.value)void load()})
onBeforeUnmount(()=>{sequence++;recordsSequence++})
useHubFeedback(writeNotice)
const fileToast=useHubToast()
watch(error,message=>{if(message)fileToast.show(message,'error')})
</script>
<template>
  <main class="hub-files" :class="{'is-dragging':dragDepth>0}" aria-label="Arquivos da empresa" @dragenter="dragEnter" @dragover="dragOver" @dragleave="dragLeave" @drop="dropFiles">
    <div v-if="dragDepth>0" class="files-drop-overlay" aria-hidden="true">Solte os arquivos para enviar para esta pasta</div>
    <header class="files-heading"><div><span class="files-eyebrow">SEU ESPAÇO DE TRABALHO</span><h1>Arquivos</h1><p>Documentos da empresa, perto de você.</p></div><button v-if="!localSpace" type="button" :aria-expanded="showHistory" aria-controls="file-history" @click="toggleHistory"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6M3 3v5h5m4-1v5l3 2"/></svg>Histórico</button></header>
    <div class="files-workspace"><nav class="files-library-nav" aria-label="Visualizações de arquivos"><span>ARQUIVOS</span><button v-for="view in libraryViews" :key="view.id" type="button" :aria-current="localSpace&&localView===view.id?'page':undefined" :disabled="writing" @click="localSpace=true;localView=view.id"><HubActionIcon :name="view.icon" />{{view.name}}</button><span>ESPAÇOS</span><button type="button" :aria-current="localSpace&&localView==='company'?'page':undefined" :disabled="writing" @click="localSpace=true;localView='company'"><HubActionIcon name="folder" />Pastas da empresa</button><p>Arquivos pessoais e pastas SMB na mesma área. Cada item indica sua origem.</p></nav><div class="files-workspace-content">
    <FilesLibrary v-if="localSpace" :view="localView" />
    <div v-show="!localSpace">
    <FilesPermissions v-if="permissionPath!==null" :path="permissionPath" @close="permissionPath=null" /><div class="files-actions"><button v-if="folderAccess.manage" type="button" :disabled="loading||writing" @click="permissionPath=path"><HubActionIcon name="access" /> Permissões</button><input ref="fileInput" type="file" multiple hidden @change="upload"><button type="button" class="files-primary" :disabled="blocked" @click="fileInput?.click()"><HubActionIcon name="upload" /> Enviar arquivo</button><button type="button" :disabled="blocked" @click="newItem('folder')"><HubActionIcon name="folder" /> Nova pasta</button><button type="button" :disabled="blocked" @click="newItem('file')"><HubActionIcon name="file" /> Novo arquivo</button><button type="button" :disabled="writing" @click="loadRecords('trash')"><HubActionIcon name="trash" /> Lixeira</button><span v-if="writing" role="status">{{uploadProgress||'Salvando no storage…'}}</span></div>
    <p class="files-drop-hint">Arraste arquivos do computador para esta pasta ou use Enviar arquivo. Até 25 MB por arquivo.</p>
    <p v-if="writeNotice" class="files-write-notice" role="status">{{writeNotice}}</p>
    <section v-if="recordMode" class="files-records" aria-label="Itens preservados" :aria-busy="recordsBusy"><div class="files-history-heading"><h2>{{recordMode==='trash'?'Lixeira':'Versões anteriores'}}</h2><button type="button" @click="recordMode=null;recordsSequence++;recordsBusy=false">Fechar</button></div><p v-if="recordMode==='version'">Até duas versões anteriores. Baixar uma versão não altera o arquivo atual.</p><p v-if="recordMode==='trash'">Itens são mantidos por 30 dias após a exclusão. A limpeza de vencidos acontece ao abrir a lixeira.</p><span v-if="recordsBusy" class="files-refresh-status" role="status">Atualizando itens…</span><FilesSkeleton v-if="recordsBusy&&!recordsReady" :rows="4" label="Carregando itens preservados" /><p v-else-if="recordsReady&&!records.length">Nenhum item disponível.</p><ul v-else :class="{'is-refreshing':recordsBusy}"><li v-for="item in records" :key="item.id"><span><strong>{{item.path}}</strong><small>{{date(item.created)}} · {{item.actor}}</small><small v-if="recordMode==='trash'&&item.expires">Exclusão definitiva a partir de {{date(item.expires)}}</small></span><div class="files-record-actions"><a v-if="recordMode==='version'" class="files-version-download" :href="'/api/files/version-download?id='+encodeURIComponent(item.id)+'&path='+encodeURIComponent(item.path)" download><HubActionIcon name="restore" /> Baixar versão</a><button type="button" :disabled="blocked||recordsBusy" @click="restoreRecord(item)"><HubActionIcon name="restore" /> Restaurar</button><button v-if="recordMode==='trash'&&canPurge" type="button" class="files-purge" :disabled="blocked||recordsBusy" @click="purgeRecord(item)"><HubActionIcon name="trash" /> Excluir definitivamente</button></div></li></ul></section>
    <div class="files-layout" :class="{'has-side-panel':selected||showHistory}">
      <aside class="files-spaces" aria-label="Espaços de arquivos"><span class="files-eyebrow">ESPAÇOS</span><button type="button" :disabled="loading||writing" aria-current="location" @click="load('')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V7l9-4 9 4v13H3Zm5 0v-5h8v5M8 8h1m6 0h1M8 11h1m6 0h1"/></svg><span>Storage da empresa<small>{{filesTestShare}}</small></span></button><div class="files-permission"><span class="files-status-dot"></span>Leitura e edição<p>Exclusões vão para a lixeira. A edição preserva a versão anterior.</p></div></aside>
      <section class="files-browser" aria-label="Navegador de arquivos" :aria-busy="loading">
        <div class="files-toolbar"><button v-if="path" type="button" class="files-back" :disabled="loading||writing" aria-label="Voltar à pasta anterior" :title="'Voltar para '+(parentFolder||'Início')" @click="goBack"><HubActionIcon name="back" /><span>Voltar</span></button><nav aria-label="Caminho da pasta"><button type="button" :disabled="loading||writing" @dragover="folderOver($event,'')" @drop="folderDrop($event,'')" @click="load('')">Início</button><template v-for="crumb in crumbs" :key="crumb.path"><span aria-hidden="true">/</span><button type="button" :disabled="loading||writing" @dragover="folderOver($event,crumb.path)" @drop="folderDrop($event,crumb.path)" @click="load(crumb.path)">{{crumb.name}}</button></template></nav><button type="button" :disabled="loading||writing" @click="load()" aria-label="Atualizar arquivos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5m-4-4a8 8 0 0 1 13-3l2 3M4 16l2 3a8 8 0 0 0 13-3"/></svg></button></div>
        <label class="files-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input v-model="query" type="search" placeholder="Buscar nesta pasta" aria-label="Buscar nesta pasta" :disabled="loading||writing"></label>
        <p v-if="error" class="files-error" role="alert">{{error}} <button type="button" :disabled="loading||writing" @click="load()">Tentar novamente</button></p>
        <span v-if="loading" class="files-refresh-status" role="status">Atualizando arquivos…</span><FilesSkeleton v-if="loading&&listingSkeleton" :rows="entries.length||4" />
        <template v-if="!error&&!(loading&&listingSkeleton)">
          <div class="files-column-labels" aria-hidden="true"><span>Nome</span><span>Modificado</span><span>Tamanho</span><span></span></div>
          <ul class="files-items" aria-label="Itens da pasta" :inert="loading" :class="{'is-refreshing':loading}">
            <li v-for="item in filtered" :key="item.path" :class="{'is-selected':selected?.path===item.path,'is-drop-target':item.kind==='folder'&&dropTarget===item.path}" @dragover="item.kind==='folder'&&folderOver($event,item.path)" @dragleave="dropTarget=''" @drop="item.kind==='folder'&&folderDrop($event,item.path)">
              <button type="button" class="files-item-main" :draggable="item.kind==='file'&&!blocked" @dragstart="startFileDrag($event,item)" @dragend="dragSource=null;dropTarget=''" :aria-label="(item.kind==='folder'?'Abrir pasta ':'Detalhes de ')+item.name" @click="choose(item)"><span class="files-item-icon" :class="item.kind"><svg viewBox="0 0 24 24" aria-hidden="true"><path v-if="item.kind==='folder'" d="M3 7V4h7l3 3h8v13H3V7Z"/><path v-else d="M5 3h9l5 5v13H5V3Zm9 0v6h5M8 13h8m-8 4h6"/></svg></span><span class="files-name">{{item.name}}<small>{{item.kind==='folder'?'Pasta':'Documento'}}</small></span></button>
              <time :datetime="item.modified">{{date(item.modified)}}</time><span class="files-size">{{item.kind==='folder'?'—':size(item.size)}}</span><div class="files-item-actions"><button v-if="item.kind==='folder'&&folderAccess.manage" type="button" :disabled="loading||writing" :aria-label="'Permissões de '+item.name" title="Permissões" @click="permissionPath=item.path"><HubActionIcon name="access" /></button><button type="button" class="files-rename" :disabled="blocked" :aria-label="'Renomear '+item.name" title="Renomear" @click="renameItem(item)"><HubActionIcon name="edit" /></button><a v-if="item.kind==='file'&&item.size<=25_000_000" class="files-download" :href="downloadUrl(item)" download :aria-label="'Baixar '+item.name"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg></a><button type="button" :disabled="blocked" class="files-remove" :aria-label="'Excluir '+item.name" @click="removeItem(item)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg></button></div>
            </li>
          </ul>
          <div v-if="!filtered.length" class="files-empty"><h2>{{query?'Nenhum resultado':'Esta pasta está vazia'}}</h2><p>{{query?'Tente outro nome nesta pasta.':'Não há arquivos disponíveis aqui.'}}</p></div>
          <footer class="files-summary"><span>{{filtered.length}} {{filtered.length===1?'item':'itens'}}</span><span v-if="truncated">Mostrando até 500 entradas desta pasta.</span><span>Downloads de até 25 MB</span></footer>

        </template>
      </section>
      <div v-if="selected||showHistory" class="files-side-panels">
        <aside v-if="selected" ref="detailsPanel" :key="selected.path" class="files-details" tabindex="-1" aria-label="Detalhes do arquivo" @keydown.esc.stop="closeDetails">
          <header class="file-detail-heading"><span class="file-detail-type">DOCUMENTO</span><button type="button" class="file-detail-close" aria-label="Fechar detalhes" title="Fechar detalhes" @click="closeDetails"><HubActionIcon name="close" /></button></header>
          <div class="file-detail-symbol"><HubActionIcon name="file" /></div><h2>{{selected.name}}</h2><p class="file-detail-subtitle">{{size(selected.size)}} · {{selected.name.split('.').pop()?.toUpperCase()}}</p>
          <dl><div><dt>Modificado</dt><dd>{{date(selected.modified)}}</dd></div><div><dt>Localização</dt><dd>{{selected.path}}</dd></div></dl>
          <div class="file-detail-actions"><button v-if="editableFile(selected.path)&&selected.size<=1_000_000" type="button" :disabled="blocked" @click="editFile(selected)"><span class="detail-action-icon"><HubActionIcon name="edit" /></span><span><strong>Editar conteúdo</strong><small>Abrir o editor de texto</small></span><span aria-hidden="true">›</span></button><button v-if="folderAccess.manage" type="button" :disabled="loading||writing" @click="permissionPath=selected.path"><span class="detail-action-icon"><HubActionIcon name="access" /></span><span><strong>Permissões</strong><small>Pessoas e níveis de acesso</small></span><span aria-hidden="true">›</span></button>
          <button type="button" :disabled="blocked" @click="openMove(selected)"><span class="detail-action-icon"><HubActionIcon name="move" /></span><span><strong>Mover para</strong><small>Organizar em outra pasta</small></span><span aria-hidden="true">›</span></button>
          <button v-if="editableFile(selected.path)" type="button" :disabled="loading||writing" @click="loadRecords('version',selected.path)"><span class="detail-action-icon"><HubActionIcon name="restore" /></span><span><strong>Versões anteriores</strong><small>Consultar e baixar cópias anteriores</small></span><span aria-hidden="true">›</span></button></div>
        </aside>
      <aside v-if="showHistory" id="file-history" class="files-history" aria-label="Histórico administrativo"><div class="files-history-heading"><h2>Atividade</h2><button type="button" :disabled="historyBusy" @click="loadHistory()">Atualizar</button></div><p>Registros de acesso pelo Beta. Ações pelo Explorer não aparecem aqui.</p><p v-if="historyError" role="alert">{{historyError}}</p><FilesSkeleton v-if="historyBusy&&!history.length" :rows="3" label="Carregando histórico" /><ol v-else :class="{'is-refreshing':historyBusy}"><li v-for="event in history" :key="event.id"><strong>{{fileActionLabels[event.action]||event.action}}</strong><span>{{event.actor}}</span><span>{{event.path||'Início'}} · {{event.result==='allowed'?'Permitido':event.result==='denied'?'Negado':'Falhou'}}</span><time :datetime="event.created">{{date(event.created)}}</time></li></ol><p class="files-history-note">Solicitar um download não confirma que o navegador terminou de recebê-lo.</p></aside>
      </div>
    </div>
    <dialog ref="moveDialog" class="files-editor" aria-label="Mover arquivo" @cancel="event=>{if(writing)event.preventDefault()}"><div class="files-move-picker"><h2>Mover {{moveSource?.name}}</h2><p>Destino: {{moveFolder||'Início'}}</p><button type="button" :disabled="writing||moveBusy" @click="browseMove('')">Início</button> <button v-if="moveFolder" type="button" :disabled="writing||moveBusy" @click="browseMove(moveFolder.split('/').slice(0,-1).join('/'))">Pasta acima</button><p v-if="moveError" role="alert">{{moveError}}</p><p v-if="moveBusy" role="status">Carregando pastas…</p><ul><li v-for="folder in moveFolders" :key="folder.path"><button type="button" :disabled="writing||moveBusy" @click="browseMove(folder.path)"><HubActionIcon name="folder" /> {{folder.name}}</button></li></ul><footer><button type="button" :disabled="writing" @click="moveDialog?.close()">Cancelar</button><button type="button" class="files-primary" :disabled="blocked||moveBusy||!!moveError||!moveSource" @click="moveSource&&moveFile(moveSource,moveFolder)">Mover para esta pasta</button></footer></div></dialog>
    <Teleport to="body"><dialog ref="conflictDialog" class="files-conflict-dialog" role="alertdialog" aria-labelledby="files-conflict-title" aria-describedby="files-conflict-description" @cancel.prevent="dismissNameConflict"><div class="files-conflict-symbol"><HubActionIcon name="file" /></div><h2 id="files-conflict-title">Este nome já está em uso</h2><p id="files-conflict-description">Já existe um arquivo ou pasta com esse nome no destino. Escolha outro nome para continuar. Nenhum item foi sobrescrito.</p><button type="button" autofocus @click="dismissNameConflict">Entendi</button></dialog></Teleport>
    <dialog ref="editor" class="files-editor files-editor-refined" :class="{'is-text-editor':formMode==='file'||formMode==='edit'}" :aria-label="formMode==='rename'?'Renomear item':formMode==='folder'?'Criar pasta':formMode==='file'?'Criar arquivo':'Editar arquivo'" @keydown="editorKeys" @cancel.prevent="requestEditorClose">
      <form @submit.prevent="saveForm">
        <header class="editor-heading"><span class="editor-heading-icon"><HubActionIcon :name="formMode==='folder'?'folder':formMode==='rename'?'edit':'file'" /></span><div><small>{{formMode==='edit'?'EDITOR DE TEXTO':formMode==='rename'?'ORGANIZAR ARQUIVOS':'SEU ESPAÇO DE TRABALHO'}}</small><h2>{{formMode==='rename'?'Renomear':formMode==='folder'?'Nova pasta':formMode==='file'?'Novo arquivo':formName}}</h2></div><button type="button" class="editor-close" :disabled="writing" aria-label="Fechar editor" @click="requestEditorClose"><HubActionIcon name="close" /></button></header>
        <p class="editor-location"><HubActionIcon name="folder" /> {{formMode==='edit'||formMode==='rename'?formPath:path||'Início'}}</p>
        <label v-if="formMode!=='edit'" class="editor-name-label">Nome<input v-model="formName" autofocus required maxlength="255" :disabled="writing" :placeholder="formMode==='folder'?'Nome da pasta':'Meu documento.txt'"></label>
        <template v-if="formMode==='file'||formMode==='edit'"><div class="editor-text-tools"><span>Texto simples <b>UTF-8</b></span><span class="editor-save-state">{{writing?'Salvando…':editorDirty?'Alterações não salvas':formMode==='edit'?'Sem alterações':'Pronto para escrever'}}</span></div><label class="editor-content-label">Conteúdo<textarea v-model="formContent" maxlength="1000000" spellcheck="false" :disabled="writing" rows="16" :autofocus="formMode==='edit'" aria-describedby="editor-content-help" placeholder="Comece a escrever…"></textarea></label><div id="editor-content-help" class="editor-status-bar"><span>{{contentLines}} {{contentLines===1?'linha':'linhas'}} · {{formContent.length}} caracteres</span><span :class="{'is-over-limit':contentBytes>1_000_000}">{{size(contentBytes)}} / 1 MB</span></div><p class="editor-version-note"><HubActionIcon name="restore" /> Ao alterar o conteúdo, preservamos até duas versões anteriores.</p></template>
        <p v-if="formError" class="files-error" role="alert">{{formError}}</p>
        <footer class="editor-footer"><small v-if="formMode==='file'||formMode==='edit'">Ctrl + S para salvar</small><div><button type="button" :disabled="writing" @click="requestEditorClose">Cancelar</button><button type="submit" class="files-primary" :disabled="!editorCanSave"><HubActionIcon name="save" /> {{writing?'Salvando…':formMode==='rename'?'Renomear':formMode==='edit'?'Salvar alterações':'Criar'}}</button></div></footer>
      </form>
    </dialog>
    <Teleport to="body"><dialog ref="discardDialog" class="files-conflict-dialog" role="alertdialog" aria-labelledby="discard-editor-title"><div class="files-conflict-symbol"><HubActionIcon name="edit" /></div><h2 id="discard-editor-title">Descartar alterações?</h2><p>Suas alterações ainda não foram salvas. Volte ao editor para continuar ou descarte as alterações.</p><div class="editor-discard-actions"><button type="button" autofocus @click="discardDialog?.close()">Continuar editando</button><button type="button" @click="discardEditor">Descartar alterações</button></div></dialog></Teleport>
    </div>
    </div></div>
  </main>
</template>
<style scoped>
.files-workspace{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}.files-workspace-content{min-width:0}.files-library-nav{display:flex;gap:8px;overflow-x:auto;max-width:100%;padding:8px 0 14px}.files-library-nav>span,.files-library-nav>p{display:none}.files-library-nav>button{display:flex;align-items:center;justify-content:flex-start;gap:10px;min-height:44px;flex:none;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--muted);font:inherit;font-size:13px;cursor:pointer}.files-library-nav>button[aria-current=page]{background:var(--soft);color:var(--blue);border-color:var(--blue)}.files-library-nav>button:focus-visible{outline:2px solid var(--blue);outline-offset:2px}.files-workspace .files-spaces{display:none}.files-workspace .files-layout{grid-template-columns:minmax(0,1fr)}@media(min-width:950px){.files-workspace{grid-template-columns:215px minmax(0,1fr)}.files-library-nav{display:flex;flex-direction:column;overflow:visible;padding:18px 12px;border:1px solid var(--line);border-radius:18px;background:var(--surface)}.files-library-nav>span{display:block;font-size:10px;letter-spacing:1.3px;color:var(--muted);padding:8px}.files-library-nav>button{border-color:transparent;background:transparent;white-space:normal;text-align:left;width:100%;font-size:12px}.files-library-nav>p{display:block;margin:8px;font-size:11px;line-height:1.7;color:var(--muted)}.files-workspace .files-layout.has-side-panel{grid-template-columns:minmax(0,1fr)}}

.files-space-switch{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 24px}.files-space-switch button{display:flex;align-items:center;gap:10px;min-height:44px;padding:12px 16px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--muted);font:inherit;cursor:pointer}.files-space-switch button[aria-pressed=true]{background:var(--soft);border-color:var(--blue);color:var(--blue)}.files-space-switch button:focus-visible{outline:2px solid var(--blue);outline-offset:3px}.hub-files{position:relative}.files-drop-hint{font-size:12px;color:var(--muted);margin:0 0 20px}.files-drop-overlay{position:absolute;inset:8px;z-index:20;display:grid;place-items:center;padding:28px;text-align:center;font-size:22px;font-weight:700;color:var(--blue);background:var(--surface);border:3px dashed var(--blue);border-radius:18px;pointer-events:none}
.hub-files{padding:32px;min-width:0;color:var(--ink)}.files-heading{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:28px;background:none;border:0;padding:0}.files-eyebrow{font-size:10px;letter-spacing:1.5px;font-weight:700;color:var(--muted)}.files-heading h1{font-size:32px;letter-spacing:-1px;margin:8px 0}.files-heading p{font-size:14px;color:var(--muted);margin:0}button,a{font:inherit}button{cursor:pointer;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);padding:10px 14px;min-height:44px}button:disabled{opacity:.5;cursor:default}button:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid var(--blue);outline-offset:3px}svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;flex-shrink:0}.files-heading>button{display:flex;gap:10px;align-items:center}.files-layout{display:grid;grid-template-columns:220px minmax(0,1fr);gap:20px;align-items:start}.files-layout.has-history{grid-template-columns:200px minmax(0,1fr) 270px}.files-spaces{padding:22px 16px;border:1px solid var(--line);border-radius:18px;background:var(--surface)}.files-spaces>button{display:flex;align-items:center;gap:12px;padding:14px 8px;margin-top:18px;width:100%;text-align:left;border:0;background:var(--soft);color:var(--blue)}.files-spaces>button>span{min-width:0;font-size:12px;font-weight:700}.files-spaces small{display:block;font-size:10px;font-weight:400;overflow-wrap:anywhere;margin-top:6px;color:var(--muted)}.files-permission{font-size:11px;margin-top:28px;color:var(--ink)}.files-status-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--blue);margin-right:6px}.files-permission p{font-size:11px;line-height:1.7;color:var(--muted);margin-bottom:0}.files-browser{min-width:0;border:1px solid var(--line);border-radius:18px;background:var(--surface);overflow:hidden}.files-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--line)}.files-toolbar nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}.files-toolbar nav button{border:0;background:none;padding:8px;font-size:12px;overflow-wrap:anywhere;max-width:100%}.files-toolbar nav>span{color:var(--muted)}.files-toolbar>button{display:grid;place-items:center;padding:10px}.files-search{display:flex;align-items:center;gap:10px;margin:20px;padding:0 14px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--muted)}.files-search input{border:0;outline:none;box-shadow:none;background:none;color:var(--ink);font:inherit;font-size:14px;padding:14px 0;min-width:0;width:100%}.files-column-labels,.files-items>li{display:grid;grid-template-columns:minmax(0,1fr) 125px 75px 44px;gap:12px;align-items:center;padding:12px 20px}.files-column-labels{font-size:10px;color:var(--muted);border-bottom:1px solid var(--line)}.files-items{list-style:none;margin:0;padding:0}.files-items>li{border-bottom:1px solid var(--line);padding-top:8px;padding-bottom:8px}.files-items>li:hover,.files-items>li.is-selected{background:var(--soft)}.files-item-main{display:flex;align-items:center;gap:12px;text-align:left;border:0;background:none;padding:8px 0;min-width:0}.files-item-icon{width:40px;height:44px;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;color:var(--muted);background:var(--bg);flex-shrink:0}.files-item-icon.folder{color:var(--blue)}.files-name{font-size:13px;overflow-wrap:anywhere;min-width:0}.files-name small{display:block;font-size:10px;margin-top:5px;color:var(--muted)}.files-items time,.files-size{font-size:11px;color:var(--muted)}.files-download{width:44px;height:44px;display:grid;place-items:center;color:var(--blue);border-radius:10px}.files-download:hover{background:var(--bg)}.files-summary{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:18px 20px;font-size:11px;color:var(--muted)}.files-empty{padding:40px 20px;text-align:center;color:var(--muted);font-size:13px}.files-empty h2{font-size:18px;color:var(--ink)}.files-error{margin:20px;padding:16px;border:1px solid var(--line);border-radius:12px;background:var(--bg);font-size:13px;line-height:1.8;overflow-wrap:anywhere}.files-error button{display:block;margin-top:12px}.files-details{padding:20px;border-top:1px solid var(--line)}.files-details h2{font-size:17px;overflow-wrap:anywhere}.files-details dl{font-size:12px}.files-details dl>div{display:flex;gap:15px;margin:12px 0}.files-details dt{color:var(--muted);min-width:80px}.files-details dd{margin:0;overflow-wrap:anywhere}.files-history{padding:20px;border:1px solid var(--line);border-radius:18px;background:var(--surface);min-width:0}.files-history-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.files-history h2{font-size:17px}.files-history button{font-size:11px;padding:8px}.files-history p{font-size:11px;line-height:1.7;color:var(--muted)}.files-history ol{list-style:none;padding:0;margin:0;max-height:60dvh;overflow:auto}.files-history li{display:grid;gap:8px;padding:18px 0;border-top:1px solid var(--line);font-size:11px;overflow-wrap:anywhere}.files-history li strong{font-size:12px}.files-history li span,.files-history li time{color:var(--muted)}
@media(max-width:1200px){.files-layout.has-history{grid-template-columns:200px minmax(0,1fr)}.files-history{grid-column:1/-1}}
@media(max-width:900px){.files-layout,.files-layout.has-history{grid-template-columns:minmax(0,1fr)}.files-spaces{display:none}}
@media(max-width:760px){.hub-files{padding:20px 12px}.files-heading{gap:12px;margin-bottom:20px}.files-heading h1{font-size:27px}.files-heading p{font-size:12px}.files-heading>button{font-size:12px;padding:10px}.files-heading>button svg{display:none}.files-eyebrow{font-size:8px}.files-toolbar{padding:12px}.files-search{margin:14px}.files-search input{font-size:16px}.files-column-labels{display:none}.files-items>li{grid-template-columns:minmax(0,1fr) 44px;gap:4px;padding:10px 14px}.files-item-main{grid-column:1;grid-row:1/3}.files-items time{display:none}.files-size{grid-column:1;padding-left:52px;font-size:10px}.files-download{grid-column:2;grid-row:1/3}.files-name{font-size:14px}.files-summary{padding:16px;font-size:10px}.files-history{padding:16px}.files-history li span,.files-history li time{font-size:12px}.files-error{margin:14px}}
</style>

<style scoped>
.files-actions button{display:inline-flex;align-items:center;justify-content:center;gap:8px}.files-item-actions button{display:inline-flex;align-items:center;gap:6px}.files-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:20px}.files-actions button{font-size:13px}.files-actions>span{font-size:12px;color:var(--muted)}button.files-primary{background:var(--blue);color:var(--bg);border-color:transparent}.files-write-notice{font-size:13px;color:var(--blue);padding:12px 0}.files-records{border:1px solid var(--line);background:var(--surface);border-radius:16px;padding:20px;margin-bottom:20px}.files-records h2{font-size:20px}.files-records p{font-size:13px;color:var(--muted)}.files-records ul{list-style:none;padding:0;max-height:45dvh;overflow:auto}.files-records li{display:flex;align-items:center;justify-content:space-between;gap:15px;border-top:1px solid var(--line);padding:14px 0}.files-records li>span{min-width:0;overflow-wrap:anywhere;font-size:13px}.files-records small{display:block;font-size:11px;color:var(--muted);margin-top:8px}.files-column-labels,.files-items>li{grid-template-columns:minmax(0,1fr) 115px 65px 145px}.files-item-actions{display:flex;justify-content:flex-end;align-items:center;gap:4px}.files-item-actions button{padding:8px;font-size:11px}.files-remove{display:grid;place-items:center;min-width:44px}.files-editor{padding:0;border:1px solid var(--line);border-radius:18px;background:var(--surface);color:var(--ink);width:min(760px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto}.files-editor::backdrop{background:#000a}.files-editor form{padding:24px}.files-editor header{display:flex;align-items:center;justify-content:space-between;padding:0;background:none;border:0}.files-editor h2{font-size:22px;overflow-wrap:anywhere}.files-editor header>button{font-size:24px}.files-editor p{font-size:12px;color:var(--muted)}.files-editor label{display:grid;gap:10px;margin-top:20px;font-size:13px}.files-editor input,.files-editor textarea{background:var(--bg);border:1px solid var(--line);border-radius:10px;color:var(--ink);font:inherit;padding:12px;width:100%;min-width:0}.files-editor textarea{font-family:monospace;resize:vertical;line-height:1.6}.files-editor footer{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}.files-editor .files-error{margin:18px 0 0;color:var(--ink)}
:global(body:has(.files-editor[open])){overflow:hidden}
@media(max-width:1100px){.files-column-labels,.files-items>li{grid-template-columns:minmax(0,1fr) 145px}.files-column-labels{display:none}.files-items>li>time,.files-items>li>.files-size{display:none}}
@media(max-width:760px){.files-actions{gap:8px}.files-actions button{flex:1 1 40%;font-size:12px}.files-items>li{grid-template-columns:minmax(0,1fr)}.files-item-main{grid-row:auto}.files-item-actions{grid-column:1;justify-content:flex-end;gap:8px}.files-item-actions .files-download{grid-column:auto;grid-row:auto}.files-editor form{padding:18px}.files-editor input,.files-editor textarea{font-size:16px}.files-records{padding:16px}}
</style>

<style scoped>
.files-details{position:fixed;z-index:150;right:20px;top:100px;width:min(360px,calc(100vw - 32px));max-height:calc(100dvh - 124px);overflow:auto;padding:24px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:18px;box-shadow:0 16px 60px #0004}.files-details:focus{outline:none}.files-details h2{margin:0 0 24px;font-size:20px;line-height:1.5}.files-details dl>div{display:grid;gap:8px;padding:14px 0;border-bottom:1px solid var(--line)}.files-details button{margin-top:12px;display:flex;align-items:center;justify-content:center;gap:8px;width:100%}@media(max-width:760px){.files-details{top:80px;right:12px;width:calc(100vw - 24px);max-height:calc(100dvh - 170px);padding:20px}}
</style>
<style scoped>
.files-column-labels,.files-items>li{grid-template-columns:minmax(0,1fr) 115px 65px 190px;gap:16px}
.files-item-actions{gap:10px;padding:6px 0}
.files-item-actions .files-download,.files-item-actions .files-remove{width:44px;height:44px;min-width:44px;padding:0;border:1px solid var(--line);border-radius:12px;background:var(--bg);display:inline-flex;align-items:center;justify-content:center}
.files-item-actions button:not(.files-remove){height:44px;padding:0 14px;gap:8px;border-radius:12px;background:var(--bg);font-size:12px;white-space:nowrap}
.files-item-actions svg{width:18px;height:18px}
.files-item-actions .files-remove{color:var(--muted)}
.files-item-actions .files-remove:hover:not(:disabled){color:#e87d74;border-color:#e87d74;background:var(--soft)}
.files-item-actions .files-download:hover,.files-item-actions button:not(.files-remove):hover:not(:disabled){background:var(--soft);border-color:var(--blue);color:var(--blue)}
@media(max-width:1100px){.files-column-labels,.files-items>li{grid-template-columns:minmax(0,1fr) 190px}}
@media(max-width:760px){.files-items>li{grid-template-columns:minmax(0,1fr);gap:10px;padding:14px}.files-item-actions{justify-content:flex-start;padding-left:52px;flex-wrap:wrap;gap:12px}}
</style>

<style scoped>
.files-record-actions{display:flex;gap:12px;flex-wrap:wrap;justify-content:flex-end}.files-record-actions button{display:inline-flex;align-items:center;gap:8px}.files-purge{color:#e87d74}@media(max-width:760px){.files-records li{align-items:flex-start;flex-direction:column}.files-record-actions{justify-content:flex-start}}
</style>

<style scoped>
.files-items>li.is-drop-target{outline:2px solid var(--blue);outline-offset:-2px;background:var(--soft)}.files-item-main[draggable=true]{cursor:grab}.files-move-picker{padding:24px}.files-move-picker p{overflow-wrap:anywhere}.files-move-picker ul{list-style:none;padding:0;max-height:40dvh;overflow:auto}.files-move-picker li>button{width:100%;text-align:left;margin-bottom:8px}.files-move-picker footer{display:flex;justify-content:flex-end;gap:12px;margin-top:24px}
</style>

<style scoped>
.files-drop-overlay{inset:auto 20px auto auto;top:12px;max-width:360px;padding:14px 20px;font-size:14px;border-width:2px;box-shadow:0 8px 24px #0003}.is-dragging .files-browser{outline:2px dashed var(--blue);outline-offset:4px}
</style>

<style scoped>
.files-records{position:relative;min-height:190px}.is-refreshing{opacity:.65}.files-refresh-status{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
</style>

<style scoped>
.files-conflict-dialog{box-sizing:border-box;width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:28px;border:1px solid var(--line);border-radius:20px;background:var(--surface);color:var(--ink);box-shadow:0 24px 80px #0005}.files-conflict-dialog::backdrop{background:#0008}.files-conflict-symbol{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;background:var(--soft);color:var(--blue)}.files-conflict-dialog h2{font-size:22px;line-height:1.4;margin:20px 0 12px}.files-conflict-dialog p{font-size:14px;line-height:1.7;color:var(--muted);margin:0 0 24px}.files-conflict-dialog button{display:block;margin-left:auto;min-height:44px;padding:10px 24px;border:0;border-radius:11px;background:var(--blue);color:var(--bg);font:inherit;cursor:pointer}.files-conflict-dialog button:focus-visible{outline:2px solid var(--blue);outline-offset:4px}
</style>

<style scoped>
/* Mobile-first row: actions share the same line and never reserve empty slots. */
.files-browser .files-items>li{grid-template-columns:minmax(0,1fr) max-content;gap:12px;padding:14px 12px;min-height:80px}
.files-browser .files-item-main{grid-column:1;grid-row:1;gap:10px;min-width:0;padding:0}
.files-browser .files-item-icon{width:40px;height:44px;border:0;background:var(--soft);border-radius:12px}
.files-browser .files-item-icon svg{width:22px;height:22px}
.files-browser .files-name{font-size:14px;line-height:1.5;overflow-wrap:anywhere}
.files-browser .files-name small{font-size:11px;margin-top:3px}
.files-browser .files-items>li>time,.files-browser .files-items>li>.files-size{display:none}
.files-browser .files-item-actions{grid-column:2;grid-row:1;display:flex;flex-wrap:nowrap;gap:6px;padding:0;align-items:center;justify-content:flex-end}
.files-browser .files-item-actions>a,.files-browser .files-item-actions>button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;border-radius:10px;border:1px solid var(--line);background:var(--bg);flex:none}
.files-browser .files-item-actions svg{display:block;width:20px;height:20px;flex:none}
.files-browser .files-action-label{display:none}
.files-browser .files-column-labels{display:none}
.files-summary{gap:8px;font-size:11px}
@media(min-width:761px){
 .files-browser .files-items>li{padding:14px 20px;gap:20px}
 .files-browser .files-item-actions{gap:10px}
 .files-browser .files-item-actions>button:not(.files-remove){width:auto;padding:0 14px;gap:8px}
 .files-browser .files-action-label{display:inline}
 .files-browser .files-name{font-size:14px}
}
@media(min-width:1301px){
 .files-browser .files-column-labels,.files-browser .files-items>li{grid-template-columns:minmax(0,1fr) 115px 65px 190px;gap:16px}
 .files-browser .files-column-labels{display:grid}
 .files-browser .files-items>li>time,.files-browser .files-items>li>.files-size{display:block}
 .files-browser .files-item-actions{grid-column:4}
}
</style>

<style scoped>
.files-browser .files-item-actions>.files-rename{width:44px;padding:0}
@media(max-width:400px){.files-browser .files-items>li:has(.files-item-actions>a){grid-template-columns:minmax(0,1fr)}.files-browser .files-items>li:has(.files-item-actions>a) .files-item-actions{grid-column:1;grid-row:2;justify-content:flex-end}}
@media(min-width:1301px){.files-browser .files-column-labels,.files-browser .files-items>li{grid-template-columns:minmax(0,1fr) 115px 65px 244px}}
</style>

<style scoped>
.files-version-download{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:10px 14px;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;color:var(--blue);text-decoration:none;background:var(--bg);font-size:13px}
</style>

<style scoped>
.files-layout.has-side-panel{grid-template-columns:minmax(0,1fr)}
.files-side-panels{min-width:0;display:grid;gap:20px;align-content:start}
.files-side-panels .files-details{position:static;inset:auto;width:auto;max-height:none;box-sizing:border-box;box-shadow:none;margin:0;padding:20px;border:1px solid var(--line);border-radius:18px;background:var(--surface);overflow-wrap:anywhere}
.files-side-panels .files-history{grid-column:auto;box-sizing:border-box}
@media(min-width:901px){
 .files-layout.has-side-panel{grid-template-columns:180px minmax(0,1fr) minmax(260px,300px);gap:16px}
}
@media(min-width:1401px){
 .files-layout.has-side-panel{grid-template-columns:220px minmax(0,1fr) 320px;gap:20px}
}
</style>

<style scoped>
.files-side-panels .files-details{padding:22px;background:linear-gradient(150deg,var(--soft),var(--surface) 40%);animation:file-panel-in .22s ease-out}
.file-detail-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;border:0;background:none;padding:0;margin:0 0 18px}
.file-detail-type{font-size:10px;font-weight:700;letter-spacing:1.5px;color:var(--muted)}
.files-side-panels .files-details .file-detail-close{display:grid;place-items:center;width:44px;min-width:44px;height:44px;padding:0;margin:0;border:0;background:transparent;border-radius:50%;color:var(--muted)}
.files-details .file-detail-close:hover{background:var(--soft);color:var(--ink)}
.file-detail-symbol{display:grid;place-items:center;width:56px;height:64px;background:var(--soft);color:var(--blue);border:1px solid var(--line);border-radius:16px;margin-bottom:18px}
.file-detail-symbol :deep(svg){width:30px;height:30px}
.files-side-panels .files-details h2{font-size:20px;line-height:1.5;margin:0}
.file-detail-subtitle{font-size:12px;color:var(--muted);margin:8px 0 20px}
.files-details dl{margin:0 0 24px}
.files-details dl>div{gap:6px;padding:14px 0;margin:0}
.file-detail-actions{display:grid;gap:10px}
.files-details .file-detail-actions>button{display:flex;align-items:center;text-align:left;gap:12px;margin:0;padding:14px 12px;min-height:70px;width:100%;border-radius:14px;background:var(--bg);transition:background .16s ease,border-color .16s ease}
.file-detail-actions button:hover:not(:disabled){border-color:var(--blue);background:var(--soft)}
.detail-action-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;flex:none;background:var(--soft);color:var(--blue)}
.file-detail-actions button>span:nth-child(2){flex:1;min-width:0}.file-detail-actions strong{display:block;font-size:13px;font-weight:600}.file-detail-actions small{display:block;margin-top:5px;font-size:10px;line-height:1.5;color:var(--muted)}.file-detail-actions button>span:last-child{color:var(--muted);font-size:22px}
@keyframes file-panel-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.files-side-panels .files-details{animation:none}.files-details .file-detail-actions>button{transition:none}}
:global(html[data-reduced-motion="true"]) .files-details,:global(html[data-mail-animations="false"]) .files-details{animation:none}
:global(html[data-reduced-motion="true"]) .file-detail-actions>button,:global(html[data-mail-animations="false"]) .file-detail-actions>button{transition:none}
</style>

<style scoped>
.files-toolbar{flex-wrap:wrap}.files-toolbar nav{flex:1}
.files-toolbar>.files-back{display:inline-flex;align-items:center;gap:8px;padding:10px 12px;background:var(--soft);color:var(--blue);font-size:12px;flex:none}
.files-editor-refined{width:calc(100vw - 24px);max-width:520px;animation:file-panel-in .18s ease-out}
.files-editor-refined.is-text-editor{max-width:980px}
.files-editor-refined form{padding:20px}
.files-editor-refined .editor-heading{display:flex;align-items:center;gap:12px;margin:0}
.editor-heading-icon{display:grid;place-items:center;width:44px;height:48px;flex:none;background:var(--soft);color:var(--blue);border-radius:12px}
.editor-heading>div{flex:1;min-width:0}.editor-heading small{display:block;font-size:8px;letter-spacing:1.3px;color:var(--muted)}.files-editor-refined .editor-heading h2{font-size:20px;line-height:1.5;margin:4px 0 0;overflow-wrap:anywhere}
.files-editor-refined .editor-close{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;flex:none}
.files-editor-refined .editor-location{display:flex;align-items:center;gap:8px;overflow-wrap:anywhere;color:var(--muted);margin:16px 0 20px;font-size:11px}
.files-editor-refined .editor-name-label{margin:18px 0;font-size:12px}
.editor-text-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:var(--soft);border:1px solid var(--line);border-bottom:0;border-radius:12px 12px 0 0;font-size:10px;color:var(--muted);flex-wrap:wrap}.editor-text-tools b{font-size:9px;margin-left:6px;color:var(--blue);font-weight:500}.editor-save-state{font-size:10px}
.files-editor-refined .editor-content-label{margin:0;gap:0;font-size:0}
.files-editor-refined .editor-content-label textarea{display:block;border-radius:0;resize:vertical;min-height:220px;height:36dvh;max-height:55dvh;font-family:Consolas,'Courier New',monospace;font-size:15px;line-height:1.8;padding:16px;border:1px solid var(--line);tab-size:2}
.editor-status-bar{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;border:1px solid var(--line);border-top:0;background:var(--bg);border-radius:0 0 12px 12px;padding:10px 14px;font-size:10px;color:var(--muted)}.is-over-limit{color:#e87d74}
.files-editor-refined .editor-version-note{display:flex;align-items:flex-start;gap:8px;font-size:10px;line-height:1.7;color:var(--muted);margin:14px 0}.editor-version-note svg{flex:none}
.files-editor-refined .editor-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding-top:18px;border-top:1px solid var(--line);margin-top:20px}
.editor-footer>small{font-size:10px;color:var(--muted)}.editor-footer>div{display:flex;gap:10px;flex:1;justify-content:flex-end}.editor-footer button{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-size:12px;min-height:46px;padding:10px 14px}
.editor-discard-actions{display:flex;flex-wrap:wrap;gap:12px}.files-conflict-dialog .editor-discard-actions button{margin:0;flex:1;font-size:12px}.files-conflict-dialog .editor-discard-actions button:first-child{background:var(--soft);color:var(--ink)}
@media(min-width:761px){.files-editor-refined form{padding:28px}.files-editor-refined .editor-content-label textarea{padding:20px;font-size:14px;height:42dvh}.files-editor-refined .editor-heading h2{font-size:23px}}
@media(prefers-reduced-motion:reduce){.files-editor-refined{animation:none}}
:global(html[data-reduced-motion="true"]) .files-editor-refined,:global(html[data-mail-animations="false"]) .files-editor-refined{animation:none}
</style>

<style scoped>
@media(max-width:760px){.editor-footer>small{display:none}.editor-footer>div{width:100%;gap:10px}.editor-footer button{white-space:nowrap}.editor-footer button[type="submit"]{flex:1}}
</style>
