<script setup lang="ts">
import {validatePst,type PstFolder,type PstRow,type PstDetail} from '~~/shared/pst-local'
const picker=ref<HTMLInputElement>(),archiveName=ref(''),busy=ref(false),error=ref(''),query=ref('')
const folders=ref<PstFolder[]>([]),trail=ref<PstFolder[]>([]),rows=ref<PstRow[]>([]),total=ref(0),offset=ref(0),detail=ref<PstDetail|null>(null)
const toast=useHubToast()
let worker:Worker|undefined,sequence=0,generation=0
const pending=new Map<number,{resolve:(value:any)=>void;reject:(error:Error)=>void}>()
const visible=computed(()=>rows.value.filter(row=>[row.subject,row.from,row.to].join(' ').toLocaleLowerCase().includes(query.value.toLocaleLowerCase())))
const current=computed(()=>trail.value.at(-1))
const body=computed(()=>{
  if(detail.value?.body)return detail.value.body
  if(!detail.value?.html)return 'Esta mensagem nao possui corpo de texto disponivel.'
  const document=new DOMParser().parseFromString(detail.value.html,'text/html')
  document.querySelectorAll('script,style,iframe,object').forEach(node=>node.remove())
  return document.body.textContent||'Mensagem sem texto.'
})
function request<T>(type:string,data:object):Promise<T>{return new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker!.postMessage({id,type,data})})}
function release(){worker?.terminate();worker=undefined;for(const item of pending.values())item.reject(new Error('Arquivo fechado.'));pending.clear()}
function close(){generation++;release();archiveName.value='';trail.value=[];folders.value=[];rows.value=[];detail.value=null;error.value='';query.value='';busy.value=false}
async function perform(action:()=>Promise<void>){if(busy.value)return;const epoch=generation;busy.value=true;error.value='';try{await action()}catch(e){if(epoch===generation)error.value=e instanceof Error?e.message:'Falha ao ler o arquivo.'}finally{if(epoch===generation)busy.value=false}}
async function load(){
  if(!current.value)return
  detail.value=null
  const result=await request<{folders:PstFolder[];rows:PstRow[];total:number}>('list',{folder:current.value.id,offset:offset.value})
  folders.value=result.folders;rows.value=result.rows;total.value=result.total
}
async function open(event:Event){
  const input=event.target as HTMLInputElement,file=input.files?.[0];input.value=''
  if(!file)return
  close()
  await perform(async()=>{
    validatePst(file.name,new Uint8Array(await file.slice(0,4).arrayBuffer()))
    worker=new Worker(new URL('../workers/pst.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{const item=pending.get(data.id);if(!item)return;pending.delete(data.id);data.error?item.reject(new Error(data.error)):item.resolve(data.result)}
    worker.onerror=()=>{for(const item of pending.values())item.reject(new Error('O leitor local parou. Feche e abra o arquivo novamente.'));pending.clear()}
    trail.value=[await request<PstFolder>('open',{file})];archiveName.value=file.name;offset.value=0;await load()
  })
}
async function navigate(folder:PstFolder,level?:number){await perform(async()=>{trail.value=level===undefined?[...trail.value,folder]:trail.value.slice(0,level+1);offset.value=0;query.value='';await load()})}
async function page(delta:number){await perform(async()=>{offset.value+=delta*40;await load()})}
async function read(row:PstRow){await perform(async()=>{detail.value=null;detail.value=await request<PstDetail>('message',{folder:current.value!.id,index:row.index})})}
async function download(index:number){await perform(async()=>{
  const result=await request<{bytes:ArrayBuffer;name:string}>('attachment',{folder:current.value!.id,index:detail.value!.index,attachment:index})
  const url=URL.createObjectURL(new Blob([result.bytes],{type:'application/octet-stream'})),link=document.createElement('a')
  link.href=url;link.download=result.name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);toast.show('Download do anexo iniciado.','success')
})}
function date(value:string){return value?new Date(value).toLocaleString('pt-BR'):''}
onBeforeUnmount(release)
</script>
<template>
  <section class="pst-local" aria-label="Leitor de arquivos PST" :aria-busy="busy">
    <header class="pst-heading"><div><p class="pst-eyebrow">SEU ACERVO DE E-MAILS</p><h1>Arquivo PST</h1><p>Consulte suas mensagens locais. Sem importar para o correio.</p></div><div class="pst-tools"><button :disabled="busy" @click="picker?.click()"><HubActionIcon name="folder"/> Abrir PST</button><button v-if="archiveName||busy" @click="close"><HubActionIcon name="close"/> Fechar arquivo</button></div></header>
    <input ref="picker" type="file" accept=".pst" hidden @change="open">
    <p class="pst-privacy"><HubActionIcon name="access"/> Somente leitura no navegador. Nada e enviado ao storage ou ao servidor. Ao fechar ou atualizar a pagina, selecione o PST novamente.</p>
    <p v-if="error" role="alert" class="pst-error">{{error}}</p>
    <div v-if="!archiveName" class="pst-welcome"><HubActionIcon name="file"/><h2>Sua caixa antiga, ao seu alcance.</h2><p>Escolha uma copia .pst para explorar pastas, ler mensagens e baixar anexos. O arquivo original permanece intacto.</p><button :disabled="busy" @click="picker?.click()">{{busy?'Abrindo arquivo…':'Escolher arquivo PST'}}</button></div>
    <template v-else>
      <nav class="pst-breadcrumb" aria-label="Pastas do PST"><strong>{{archiveName}}</strong><button v-if="trail.length>1" :disabled="busy" @click="navigate(trail[trail.length-2]!,trail.length-2)"><HubActionIcon name="back"/> Voltar</button><button v-for="(folder,index) in trail" :key="folder.id" :disabled="busy" @click="navigate(folder,index)">{{folder.name}}</button></nav>
      <div class="pst-grid" :class="{'pst-has-detail':detail}">
        <aside class="pst-folders"><h2>Pastas</h2><button v-for="folder in folders" :key="folder.id" :disabled="busy" @click="navigate(folder)"><HubActionIcon name="folder"/><span>{{folder.name}}</span><small>{{folder.count}}</small></button><p v-if="!folders.length">Sem subpastas.</p></aside>
        <section class="pst-list" aria-label="Mensagens do PST"><label class="pst-search"><HubActionIcon name="search"/><input v-model="query" placeholder="Buscar nesta pagina" aria-label="Buscar nesta pagina"></label><p class="pst-count">{{total}} mensagens nesta pasta</p><p v-if="busy" role="status" class="pst-loading">Lendo arquivo local…</p><button v-for="row in visible" :key="row.index" class="pst-message" :class="{selected:detail?.index===row.index}" :disabled="busy" @click="read(row)"><span>{{row.from||'Remetente nao informado'}}</span><time>{{date(row.date)}}</time><strong>{{row.subject}}</strong><small v-if="row.to">Para: {{row.to}}</small></button><p v-if="!visible.length&&!busy" class="pst-count">{{query?'Nenhuma mensagem nesta pagina corresponde a busca.':'Nenhuma mensagem nesta pasta.'}}</p><footer><button :disabled="busy||offset===0" @click="page(-1)">Anterior</button><span>{{total?offset+1:0}}–{{Math.min(offset+40,total)}} de {{total}}</span><button :disabled="busy||offset+40>=total" @click="page(1)">Proxima</button></footer></section>
        <Transition name="pst-reader"><article v-if="detail" class="pst-detail"><button class="pst-close" aria-label="Fechar mensagem" @click="detail=null"><HubActionIcon name="close"/></button><h2>{{detail.subject}}</h2><dl><dt>De</dt><dd>{{detail.from}}</dd><dt>Para</dt><dd>{{detail.to||'Nao informado'}}</dd><template v-if="detail.cc"><dt>Cc</dt><dd>{{detail.cc}}</dd></template><dt>Data</dt><dd>{{date(detail.date)}}</dd></dl><p class="pst-body">{{body}}</p><section v-if="detail.attachments.length" class="pst-attachments"><h3>Anexos</h3><button v-for="item in detail.attachments" :key="item.index" :disabled="busy||!item.downloadable" @click="download(item.index)"><HubActionIcon name="download"/><span>{{item.name}}</span><small>{{item.downloadable?'Baixar':'Indisponivel (incorporado ou acima de 25 MB)'}}</small></button></section></article></Transition>
      </div>
    </template>
  </section>
</template>
<style scoped>
.pst-local{padding:24px 16px;color:var(--ink);min-width:0}.pst-heading{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}.pst-heading h1{font-size:30px;margin:6px 0}.pst-heading p,.pst-privacy,.pst-count{color:var(--muted);line-height:1.6}.pst-eyebrow{font-size:11px;letter-spacing:2px;font-weight:700}.pst-tools{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.pst-local button{min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:11px 15px;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:12px;cursor:pointer}.pst-local button:disabled{opacity:.55;cursor:default}.pst-local button:focus-visible,.pst-local input:focus-visible{outline:2px solid var(--blue);outline-offset:3px}.pst-local button:not(:disabled):hover{background:var(--soft)}.pst-privacy{display:flex;align-items:flex-start;gap:10px;font-size:12px;padding:16px;background:var(--soft);border-radius:12px}.pst-error{padding:16px;border:1px solid var(--blue);border-radius:12px}.pst-welcome{padding:60px 20px;text-align:center;border:1px dashed var(--line);border-radius:24px;margin-top:24px;background:radial-gradient(ellipse at top,var(--soft),var(--surface) 70%)}.pst-welcome>svg{width:44px;height:44px;color:var(--blue)}.pst-welcome p{max-width:520px;margin:16px auto 24px;line-height:1.7;color:var(--muted)}.pst-breadcrumb{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:20px 0;overflow-wrap:anywhere}.pst-breadcrumb strong{width:100%;font-size:13px;color:var(--muted)}.pst-grid{display:grid;gap:16px;min-width:0}.pst-folders,.pst-list,.pst-detail{border:1px solid var(--line);border-radius:18px;background:var(--surface);min-width:0;overflow:hidden}.pst-folders{padding:16px;max-height:230px;overflow:auto}.pst-folders h2{font-size:14px;margin:0 0 12px}.pst-folders button{width:100%;border:0;text-align:left;justify-content:flex-start}.pst-folders button span{overflow-wrap:anywhere;flex:1}.pst-folders small{color:var(--muted)}.pst-search{display:flex;gap:10px;align-items:center;margin:16px;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg)}.pst-search input{width:100%;min-width:0;border:0;background:transparent;color:var(--ink);padding:6px}.pst-count,.pst-loading{padding:0 16px;font-size:12px}.pst-local .pst-message{display:grid;width:100%;text-align:left;justify-content:stretch;border:0;border-top:1px solid var(--line);border-radius:0;padding:20px;gap:8px;overflow-wrap:anywhere}.pst-message.selected{background:var(--soft);box-shadow:inset 3px 0 var(--blue)}.pst-message time,.pst-message small{font-size:11px;color:var(--muted)}.pst-message strong{font-size:14px}.pst-list footer{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px;border-top:1px solid var(--line);font-size:11px}.pst-detail{position:relative;padding:24px;overflow-wrap:anywhere}.pst-detail h2{padding-right:40px;font-size:22px;line-height:1.4}.pst-local .pst-close{position:absolute;right:12px;top:12px;padding:10px}.pst-detail dl{display:grid;grid-template-columns:40px 1fr;gap:10px;font-size:12px;line-height:1.6}.pst-detail dt{color:var(--muted)}.pst-detail dd{margin:0}.pst-body{white-space:pre-wrap;line-height:1.8;font-size:15px;padding-top:20px;border-top:1px solid var(--line)}.pst-attachments{border-top:1px solid var(--line);margin-top:24px}.pst-attachments button{width:100%;margin-bottom:10px;flex-wrap:wrap;justify-content:flex-start}.pst-attachments span{overflow-wrap:anywhere;flex:1}.pst-attachments small{color:var(--muted)}.pst-reader-enter-active,.pst-reader-leave-active{transition:opacity .2s,transform .2s}.pst-reader-enter-from,.pst-reader-leave-to{opacity:0;transform:translateX(12px)}@media(max-width:899px){.pst-has-detail .pst-folders,.pst-has-detail .pst-list{display:none}}@media(min-width:900px){.pst-local{padding:32px}.pst-grid{grid-template-columns:210px minmax(260px,1fr)}.pst-folders{max-height:70vh}.pst-has-detail{grid-template-columns:180px minmax(240px,.8fr) minmax(0,1.2fr)}.pst-detail,.pst-list{max-height:75vh;overflow:auto}}@media(prefers-reduced-motion:reduce){.pst-reader-enter-active,.pst-reader-leave-active{transition:none}}:global([data-reduced-motion="true"]) .pst-reader-enter-active,:global([data-reduced-motion="true"]) .pst-reader-leave-active{transition:none}
</style>
