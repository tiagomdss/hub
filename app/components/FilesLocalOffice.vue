<script setup lang="ts">
type Document={id:string;name:string;size:number;modified:string;type:string}
const docs=ref<Document[]>([]),busy=ref(false),uploading=ref(false),error=ref(''),query=ref(''),active=ref<Document|null>(null),input=ref<HTMLInputElement|null>(null),dragging=ref(false)
const toast=useHubToast()
const filtered=computed(()=>docs.value.filter(doc=>doc.name.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())))
async function refresh(){busy.value=true;error.value='';try{docs.value=await $fetch<Document[]>('/api/office-local/documents',{retry:0})}catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível listar os documentos locais.'}finally{busy.value=false}}
async function upload(files:File[]){
  if(uploading.value)return
  uploading.value=true;error.value=''
  try{for(const file of files){if(!/\.(docx|xlsx|pptx)$/i.test(file.name)||file.size>25_000_000)throw Error('Envie DOCX, XLSX ou PPTX de até 25 MB.');await $fetch('/api/office-local/upload',{method:'POST',body:file,headers:{'Content-Type':'application/octet-stream','X-Office-Name':encodeURIComponent(file.name)},retry:0,timeout:40000})}toast.show('Documentos salvos neste computador.');await refresh()}
  catch(e:any){error.value=e?.data?.statusMessage||e.message||'Não foi possível enviar o documento.';toast.show(error.value,'error');await refresh()}
  finally{uploading.value=false}
}
function picked(event:Event){const element=event.target as HTMLInputElement;void upload(Array.from(element.files||[]));element.value=''}
function drop(event:DragEvent){dragging.value=false;void upload(Array.from(event.dataTransfer?.files||[]))}
const modified=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value))
onMounted(refresh)
</script>
<template>
  <section class="local-files" :class="{'is-over':dragging}" aria-label="Arquivos locais" :aria-busy="busy||uploading" @dragenter.prevent.stop="dragging=true" @dragover.prevent.stop @dragleave.prevent.stop="dragging=false" @drop.prevent.stop="drop">
    <header><div><small>NESTE COMPUTADOR</small><h2>Arquivos locais</h2><p>Clique em um documento para editar no Collabora. Os arquivos ficam neste PC, separados do storage.</p></div><div class="local-toolbar"><input ref="input" hidden type="file" multiple accept=".docx,.xlsx,.pptx" @change="picked"><button type="button" class="local-upload" :disabled="uploading" @click="input?.click()"><HubActionIcon name="upload" /> {{uploading?'Enviando…':'Enviar arquivo'}}</button><button type="button" aria-label="Atualizar documentos locais" :disabled="busy" @click="refresh"><HubActionIcon name="restore" /></button></div></header>
    <label class="local-search"><HubActionIcon name="file" /><input v-model="query" type="search" aria-label="Buscar arquivo local" placeholder="Buscar arquivo local"></label>
    <p v-if="error" role="alert">{{error}}</p><p v-if="uploading" role="status">Salvando os documentos no disco local…</p>
    <FilesSkeleton v-if="busy&&!docs.length" :rows="3" />
    <ul v-else class="local-list"><li v-for="doc in filtered" :key="doc.id"><button type="button" @click="active=doc"><span class="local-file-icon"><HubActionIcon name="file" /></span><span class="local-file-name"><strong>{{doc.name}}</strong><small>{{doc.type.toUpperCase()}} · {{(doc.size/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})}} KB</small></span><time :datetime="doc.modified">{{modified(doc.modified)}}</time><span class="local-open"><HubActionIcon name="edit" /><span>Abrir</span></span></button></li></ul>
    <p v-if="!busy&&!filtered.length">{{query?'Nenhum documento encontrado.':'Envie seu primeiro documento ou arraste-o para cá.'}}</p>
    <footer>DOCX, XLSX e PPTX · Até 25 MB por arquivo · Até duas versões anteriores</footer>
    <HubOfficeLocal v-if="active" :document="active.id" :document-name="active.name" @close="active=null;refresh()" />
  </section>
</template>
<style scoped>
.local-files{min-width:0;padding:20px;background:var(--surface);border:1px solid var(--line);border-radius:20px;animation:local-enter .2s ease-out}.local-files.is-over{outline:2px dashed var(--blue);outline-offset:4px}.local-files header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px}.local-files h2{margin:8px 0;font-size:24px}.local-files p,.local-files footer{color:var(--muted);font-size:13px;line-height:1.7}.local-files header small{color:var(--blue);font-size:11px;letter-spacing:1.4px}.local-toolbar{display:flex;gap:10px}.local-files button{min-height:44px;border:1px solid var(--line);border-radius:12px;padding:12px;background:var(--bg);color:var(--ink);font:inherit;cursor:pointer;display:flex;align-items:center;gap:10px}.local-files button:disabled{opacity:.5}.local-toolbar .local-upload{background:var(--soft);color:var(--blue)}.local-files :focus-visible{outline:2px solid var(--blue);outline-offset:3px}.local-search{display:flex;gap:12px;align-items:center;margin:24px 0;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--bg)}.local-search input{width:100%;min-width:0;border:0;background:transparent;color:var(--ink);font:inherit;font-size:16px}.local-list{list-style:none;padding:0;margin:0}.local-list li+li{border-top:1px solid var(--line)}.local-list button{width:100%;border:0;background:transparent;text-align:left;border-radius:8px;padding:16px 0;gap:14px;flex-wrap:wrap;transition:background .15s ease}.local-list button:hover{background:var(--soft)}.local-file-icon{width:44px;height:48px;flex:none;display:grid;place-items:center;border-radius:12px;background:var(--soft);color:var(--blue)}.local-file-name{flex:1;min-width:0}.local-file-name strong{display:block;overflow-wrap:anywhere;font-size:15px}.local-file-name small{display:block;margin-top:6px;color:var(--muted);font-size:12px}.local-list time{display:none;font-size:12px;color:var(--muted)}.local-open{display:flex;align-items:center;gap:8px;color:var(--blue);padding:10px}.local-open>span{display:none}.local-files footer{border-top:1px solid var(--line);padding-top:18px;margin-top:12px}@media(min-width:700px){.local-files{padding:28px}.local-list time,.local-open>span{display:block}}@keyframes local-enter{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.local-files{animation:none}}:global(html[data-reduced-motion="true"]) .local-files,:global(html[data-mail-animations="false"]) .local-files{animation:none}
</style>
