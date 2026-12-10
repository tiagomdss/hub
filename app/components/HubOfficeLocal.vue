<script setup lang="ts">
const props=defineProps<{document:string;documentName?:string;sourcePath?:string}>()
const emit=defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement|null>(null),leave=ref<HTMLDialogElement|null>(null),opening=ref(false),error=ref(''),frame=ref('')
async function open(){
  if(opening.value)return
  opening.value=true;error.value=''
  try{
    const result=await $fetch<{url:string}>(props.sourcePath?'/api/files/office':'/api/office-local/session',{method:'POST',retry:0,timeout:40000,body:props.sourcePath?{path:props.sourcePath}:{engine:'collabora',document:props.document}})
    if(!/^http:\/\/127\.0\.0\.1:8782\/session\/[a-f0-9]{64}$/.test(result.url))throw Error()
    frame.value=result.url
  }catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível abrir o Collabora local. Verifique se o Docker está em execução.'}
  finally{opening.value=false}
}
function requestClose(){if(frame.value){leave.value?.showModal();return}dialog.value?.close()}
function leaveEditor(){leave.value?.close();frame.value='';dialog.value?.close()}
function protect(event:BeforeUnloadEvent){if(frame.value){event.preventDefault();event.returnValue=''}}
onMounted(()=>{dialog.value?.showModal();window.addEventListener('beforeunload',protect);void open()})
onBeforeUnmount(()=>{window.removeEventListener('beforeunload',protect);leave.value?.close();dialog.value?.close()})
</script>
<template>
  <Teleport to="body">
    <dialog ref="dialog" class="office-local" :class="{'has-editor':!!frame}" aria-labelledby="office-local-title" @close="emit('close')" @cancel.prevent="requestClose">
      <header><div><small>COLLABORA · {{sourcePath?'ARQUIVO DA EMPRESA':'MEUS ARQUIVOS'}}</small><h2 id="office-local-title">{{documentName||document}}</h2></div><button type="button" aria-label="Fechar editor" @click="requestClose"><HubActionIcon name="close" /></button></header>
      <p v-if="opening" role="status">Abrindo o documento no Collabora…</p>
      <p v-if="error" role="alert">{{error}}</p><button v-if="error&&!opening" type="button" @click="open">Tentar novamente</button>
      <template v-if="frame"><p class="office-editor-note">Aguarde o editor confirmar o salvamento antes de sair. Sessão local de até 30 minutos.</p><iframe :src="frame" :title="'Collabora — '+(documentName||document)" allow="clipboard-read; clipboard-write; fullscreen" referrerpolicy="no-referrer"></iframe></template>
    </dialog>
    <dialog ref="leave" class="office-local" role="alertdialog" aria-labelledby="office-leave-title"><h2 id="office-leave-title">Fechar o documento?</h2><p>Confirme que o Collabora terminou de salvar suas alterações. O fechamento pode levar alguns segundos para concluir a gravação.</p><footer><button type="button" autofocus @click="leave?.close()">Continuar editando</button><button type="button" @click="leaveEditor">Fechar editor</button></footer></dialog>
  </Teleport>
</template>
<style scoped>
.office-local{box-sizing:border-box;width:calc(100vw - 24px);max-width:760px;max-height:calc(100dvh - 24px);padding:20px;overflow:auto;border:1px solid var(--line);border-radius:20px;background:var(--surface);color:var(--ink);font:inherit;animation:office-in .2s ease-out}.office-local::backdrop{background:#000a}.office-local header{display:flex;align-items:center;justify-content:space-between;gap:12px;border:0;background:none;padding:0}.office-local header small{font-size:9px;letter-spacing:1.2px;color:var(--blue)}.office-local h2{font-size:23px;margin:8px 0;overflow-wrap:anywhere}.office-local p{font-size:12px;line-height:1.8;color:var(--muted)}.office-local button{min-height:44px;padding:10px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);font:inherit;font-size:12px;cursor:pointer}.office-local button:disabled{opacity:.5;cursor:default}.office-local header button{width:44px;padding:0;flex:none;display:grid;place-items:center}.office-local :focus-visible{outline:2px solid var(--blue);outline-offset:3px}.office-engines{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:24px 0}.office-engines button{text-align:left;padding:18px 12px}.office-engines button[aria-pressed=true]{border-color:var(--blue);background:var(--soft)}.office-engines strong,.office-engines small{display:block}.office-engines small{font-size:10px;color:var(--muted);margin-top:8px;line-height:1.6}.office-documents{padding:0;list-style:none}.office-documents li{display:flex;align-items:center;gap:12px;border-top:1px solid var(--line);padding:16px 0}.office-document-icon{display:grid;place-items:center;width:40px;height:44px;background:var(--soft);color:var(--blue);border-radius:12px;flex:none}.office-documents li>span:nth-child(2){flex:1;min-width:0}.office-documents strong,.office-documents small{display:block;overflow-wrap:anywhere}.office-documents strong{font-size:13px}.office-documents small{font-size:10px;color:var(--muted);margin-top:6px}.office-local footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:24px}.office-local footer>span{font-size:10px;color:var(--muted)}.office-local footer button{display:flex;align-items:center;gap:8px}.office-local.has-editor{position:fixed;inset:12px;width:calc(100vw - 24px);height:calc(100dvh - 24px);max-width:none;max-height:none;margin:0;display:flex;flex-direction:column;padding:12px;overflow:hidden}.has-editor h2{font-size:15px}.has-editor header small{font-size:8px}.has-editor iframe{width:100%;flex:1;min-height:0;border:0;border-radius:10px;background:white}.office-editor-note{margin:8px 0!important;font-size:10px!important}.office-leave{position:absolute;inset:auto 16px 16px;padding:24px;background:var(--surface);border:1px solid var(--line);border-radius:16px;box-shadow:0 12px 70px #0008}.office-leave button{margin-right:10px}.office-local header>div{min-width:0}@media(min-width:761px){.office-local{padding:28px}.office-local.has-editor{padding:16px}}
@keyframes office-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.office-local{animation:none}}:global(html[data-reduced-motion="true"]) .office-local,:global(html[data-mail-animations="false"]) .office-local{animation:none}
</style>
