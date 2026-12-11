<script setup lang="ts">
import {displayPersonName} from '~~/shared/person-name'
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
const props=defineProps<{embedded?:boolean;group?:'email'|'id'}>()
import {isCorporateContact} from '~~/shared/contact-policy'
import {contactIsReadOnly,contactEditorDirty} from '~~/shared/contact-editor'
type Contact={id:string;name:string;email:string;phone:string;company:string;version:string;readOnly?:boolean;directoryId?:string;department?:string;title?:string}
const emit=defineEmits<{close:[]}>()
const items=ref<Contact[]>([]),q=ref(''),offset=ref(0),more=ref(false),loading=ref(false),saving=ref(false),uncertain=ref(false),error=ref(''),notice=ref('')
const selected=ref<Contact|null>(null),editing=ref(false),name=ref(''),email=ref(''),phone=ref(''),company=ref(''),requestId=ref('')
const readOnly=computed(()=>contactIsReadOnly(selected.value,props.group))
const dirty=computed(()=>contactEditorDirty(selected.value,{name:name.value,email:email.value,phone:phone.value,company:company.value},editing.value,readOnly.value))
const corporateEmail=computed(()=>isCorporateContact(email.value))
const panel=ref<HTMLElement|null>(null)
const photoOpen=ref(false)
const photoAvailable=ref(false)
function expandPhoto(){if(photoAvailable.value&&selected.value?.directoryId)photoOpen.value=true}
function closePhoto(){photoOpen.value=false}
watch(()=>selected.value?.id,()=>{closePhoto();photoAvailable.value=false},{flush:'sync'})
onDeactivated(closePhoto)
const corporateGroup=computed(()=>props.group==='id')
const pageHistory=ref<number[]>([]),nextOffset=ref(50)
const committedQuery=ref('')
function paginate(forward:boolean){
  if(loading.value||saving.value||dirty.value||(!forward&&!pageHistory.value.length)||(forward&&!more.value))return
  return loadPage(forward ? nextOffset.value : pageHistory.value.at(-1)!,
    forward ? [...pageHistory.value,offset.value] : pageHistory.value.slice(0,-1),committedQuery.value)
}
function search(){return loadPage(0,[],q.value.trim())}
function refresh(){return loadPage(offset.value,pageHistory.value,committedQuery.value)}
let origin:HTMLElement|null=null
async function loadPage(target:number,history:number[],query:string){
  if(loading.value||saving.value||dirty.value)return
  loading.value=true;error.value=''
  try{
    const data=await $fetch<{contacts:Contact[];more:boolean;nextOffset:number}>('/api/mail/addressbook',{query:{q:query,offset:target,group:props.group||'email'},retry:0,timeout:90000})
    // Publish the results and their cursor together; a failed request leaves the last page intact.
    items.value=data.contacts;more.value=data.more;nextOffset.value=data.nextOffset
    offset.value=target;pageHistory.value=history;committedQuery.value=query
    uncertain.value=false;editing.value=false;selected.value=null
  }catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível consultar os contatos.'}
  finally{loading.value=false}
}
async function choose(item:Contact|null){if(loading.value||saving.value||uncertain.value)return;if(dirty.value&&!await confirmDialog('Trocar de contato? As alterações não salvas serão perdidas.'))return;selected.value=item;name.value=item?.name||'';email.value=item?.email||'';phone.value=item?.phone||'';company.value=item?.company||'';requestId.value=crypto.randomUUID();editing.value=!contactIsReadOnly(item,props.group);notice.value='';error.value=''}
async function save(){
  if(readOnly.value||corporateEmail.value){error.value='Contatos @ntl.com.br são mantidos no LDAP e não podem ser editados pelo Hub.';return}
  if(saving.value||loading.value||uncertain.value||!await confirmDialog('Salvar este contato pessoal na sua conta de e-mail?'))return
  saving.value=true;error.value='';notice.value=''
  try{await $fetch('/api/mail/addressbook',{method:'POST',retry:0,timeout:25000,body:{confirmed:true,requestId:requestId.value,id:selected.value?.id,version:selected.value?.version,name:name.value,email:email.value,phone:phone.value,company:company.value}});editing.value=false;selected.value=null;saving.value=false;await refresh();notice.value='Contato salvo na sua conta.'}
  catch(e:any){const status=e?.statusCode||e?.response?.status;uncertain.value=!status||status>=500||status===409;error.value=e?.data?.statusMessage||'Confira a lista antes de repetir a gravação.'}
  finally{saving.value=false}
}
async function close(){if(saving.value)return;if(dirty.value&&!await confirmDialog('Fechar contatos? As alterações não salvas serão perdidas.'))return;emit('close')}
function keys(event:KeyboardEvent){if(props.embedded)return;if(event.key==='Escape'){event.preventDefault();close()}if(event.key!=='Tab')return;const nodes=Array.from(panel.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')||[]).filter(node=>node.getClientRects().length);if(event.shiftKey&&document.activeElement===nodes[0]){event.preventDefault();nodes.at(-1)?.focus()}else if(!event.shiftKey&&document.activeElement===nodes.at(-1)){event.preventDefault();nodes[0]?.focus()}}
onMounted(()=>{origin=document.activeElement as HTMLElement;if(!props.embedded)panel.value?.querySelector('button')?.focus();void refresh()})
onBeforeUnmount(()=>{closePhoto();if(origin?.isConnected)origin.focus()})
useHubFeedback(notice)
</script>
<template>
  <div class="addressbook-overlay" :class="{'is-app':embedded}" @click.self="close" @keydown="keys">
    <section ref="panel" class="addressbook-panel" :role="embedded?'region':'dialog'" :aria-modal="embedded?undefined:true" aria-labelledby="addressbook-title">
      <header><div><small>CONTATOS</small><h2 id="addressbook-title">{{corporateGroup?'Contatos do ID NTL':'Contatos de e-mail'}}</h2></div><UButton color="neutral" variant="ghost" v-if="!embedded" :disabled="saving" @click="close" aria-label="Fechar contatos">×</UButton></header>
      <p class="addressbook-intro">{{corporateGroup?'Pessoas do diretório da empresa. Dados e fotos são consultados no ID NTL; alterações são feitas no sistema de identidade.':'Sua agenda de e-mail editável. Os contatos corporativos são consultados no ID NTL via UDM.'}}</p>
      <p v-if="error" class="compose-error" role="alert">{{error}}</p>
      <p v-if="notice" class="compose-notice" role="status">{{notice}}</p>
      <form class="addressbook-search my-5 flex flex-wrap gap-2" @submit.prevent="search">
        <UInput class="min-w-0 basis-full md:flex-1 md:basis-auto" v-model="q" maxlength="100" :placeholder="corporateGroup?'Buscar pessoas no diretório':'Buscar contatos pessoais'" :aria-label="corporateGroup?'Buscar pessoas no diretório':'Buscar contatos pessoais'" :disabled="loading||saving||dirty" />
        <UButton type="submit" icon="i-lucide-search" :loading="loading" :disabled="loading||saving||dirty">Buscar</UButton>
        <UButton type="button" color="neutral" variant="outline" icon="i-lucide-refresh-cw" :disabled="loading||saving||dirty" @click="refresh">Atualizar</UButton>
        <UButton icon="i-lucide-plus" v-if="!corporateGroup" type="button" :disabled="loading||saving||uncertain" @click="choose(null)">Novo contato</UButton>
      </form>
      <div class="addressbook-columns grid min-w-0 grid-cols-1 items-start gap-5 md:grid-cols-[minmax(240px,360px)_minmax(0,1fr)]!">
        <div class="addressbook-list" :aria-busy="loading">
          <p v-if="loading" role="status">Carregando contatos...</p>
          <UButton color="neutral" variant="outline" class="!justify-start" v-for="item in items" :key="item.id" :aria-pressed="selected?.id===item.id" :disabled="loading||saving||uncertain" @click="choose(item)">
            <span class="contact-avatar"><HubAvatar :name="item.name||item.email" :directory-id="item.directoryId" /></span>
            <span><strong>{{displayPersonName(item.name||item.email)}}</strong><small>{{item.email}}{{contactIsReadOnly(item,props.group)?' · Corporativo, somente leitura':''}}</small></span>
          </UButton>
          <p v-if="!loading&&!items.length">Nenhum contato encontrado nesta página.</p>
          <footer><UButton color="neutral" variant="outline" :disabled="loading||saving||dirty||offset===0" @click="paginate(false)">Anterior</UButton><span>Página {{pageHistory.length+1}}</span><UButton color="neutral" variant="outline" :disabled="loading||saving||dirty||!more" @click="paginate(true)">Próxima</UButton></footer>
        </div>
        <section v-if="selected&&readOnly" class="addressbook-details ml-0! mr-auto! w-full! max-w-[760px]! justify-self-start!" aria-label="Dados do contato corporativo">
          <div class="contact-profile-heading">
            <UButton type="button" color="neutral" variant="ghost" class="contact-profile-avatar" :disabled="!photoAvailable" :aria-label="'Ampliar foto de '+displayPersonName(selected.name||selected.email)" :title="photoAvailable?'Ampliar foto':''" @click="expandPhoto"><HubAvatar :key="selected.id" :name="selected.name||selected.email" :directory-id="selected.directoryId" @available="photoAvailable=$event" /></UButton>
            <div><span class="contact-readonly-label">DIRETÓRIO DA EMPRESA · SOMENTE LEITURA</span><h3>{{displayPersonName(selected.name||selected.email)}}</h3><p v-if="selected.title">{{selected.title}}</p></div>
          </div>
          <dl class="contact-details-list">
            <div><dt>Nome</dt><dd>{{displayPersonName(selected.name)||'Não informado'}}</dd></div>
            <div><dt>E-mail</dt><dd>{{selected.email||'Não informado'}}</dd></div>
            <div><dt>Telefone</dt><dd>{{selected.phone||'Não informado'}}</dd></div>
            <div><dt>Empresa</dt><dd>{{selected.company||'Não informada'}}</dd></div>
            <div v-if="selected.department"><dt>Departamento</dt><dd>{{selected.department}}</dd></div>
          </dl>
          <p class="contact-directory-note">Dados mantidos no ID NTL. Para atualizar estas informações ou a foto, utilize o sistema de identidade.</p>
        </section>
        <form v-else-if="editing" class="addressbook-edit" @submit.prevent="save">
          <h3>{{selected?'Editar contato':'Novo contato'}}</h3>
          <p v-if="corporateEmail" class="compose-notice" role="status">Contatos @ntl.com.br são mantidos no LDAP. A edição não é permitida aqui.</p>
          <label>Nome<UInput v-model="name" required maxlength="200" :disabled="loading||saving||uncertain" /></label>
          <label>E-mail<UInput v-model="email" type="email" required maxlength="200" :disabled="loading||saving||uncertain" /></label>
          <label>Celular<UInput v-model="phone" type="tel" maxlength="200" :disabled="loading||saving||uncertain" /></label>
          <label>Empresa<UInput v-model="company" maxlength="200" :disabled="loading||saving||uncertain" /></label>
          <footer><UButton type="button" color="neutral" variant="outline" :disabled="saving" @click="editing=false;selected=null">Cancelar</UButton><UButton type="submit" :loading="saving" class="contact-save" :disabled="loading||saving||uncertain||corporateEmail||!name.trim()||!email.trim()||!dirty">{{saving?'Salvando...':'Salvar contato'}}</UButton></footer>
        </form>
        <div v-else class="addressbook-placeholder"><h3>{{corporateGroup?'Pessoas do ID NTL':'Uma agenda que acompanha seu correio'}}</h3><p>{{corporateGroup?'Selecione uma pessoa para consultar seus dados e foto.':'Selecione um contato ou crie um novo. Os contatos pessoais também podem aparecer nas sugestões de destinatários.'}}</p></div>
      </div>
    </section>
    <UModal v-model:open="photoOpen" title="Foto ampliada do contato" :ui="{content:'max-w-[720px]! max-h-[90dvh]! overflow-hidden!',header:'relative! min-h-0! shrink-0! px-5! py-4! bg-transparent!',body:'min-h-0! overflow-hidden! p-4! sm:p-5!'}"><template #body>
      <div v-if="selected" class="contact-photo-content p-0! [&_img]:mx-auto! [&_img]:h-[min(55dvh,520px)]! [&_img]:max-h-[calc(90dvh-180px)]! [&_img]:w-auto! [&_img]:max-w-full! [&_img]:object-contain! [&_p]:mt-3! [&_p]:text-sm!">
        <img v-if="selected.directoryId&&photoAvailable" :src="'/api/directory/avatar/'+selected.directoryId" :alt="'Foto de '+displayPersonName(selected.name||selected.email)" referrerpolicy="no-referrer">
        <p>{{displayPersonName(selected.name||selected.email)}}</p>
      </div>
    </template></UModal>
  </div>
</template>
<style scoped>
@reference "tailwindcss";
.addressbook-overlay{@apply fixed inset-0 z-[130] grid place-items-center bg-black/40 p-3 backdrop-blur-sm md:p-6}
.addressbook-panel{@apply w-full max-w-[940px] max-h-[90dvh] overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-2xl md:p-6}
header{@apply flex items-center justify-between gap-4}
header small{@apply text-xs tracking-widest text-[var(--muted)]}
h2{@apply my-2 text-2xl}
.addressbook-intro{@apply text-sm leading-7 text-[var(--muted)]}
.addressbook-list{@apply min-w-0 max-h-[35dvh] overflow-auto md:max-h-[55dvh]}
.addressbook-list>button{@apply mb-2 flex w-full items-center gap-3 p-3 text-left}
.addressbook-list>button[aria-pressed=true]{@apply border-[var(--blue)] bg-[var(--soft)]}
.addressbook-list>button>span:last-child{@apply grid min-w-0 gap-1}
.addressbook-list strong,.addressbook-list small{@apply truncate}
.addressbook-list strong{@apply text-sm}
.addressbook-list small{@apply text-xs text-[var(--muted)]}
.contact-avatar{@apply grid size-9 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-xs text-[var(--blue)]}
footer{@apply mt-5 flex items-center justify-between gap-2 text-xs}
.addressbook-edit,.addressbook-details{@apply min-w-0 self-start rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-4 md:p-6}
.addressbook-edit h3{@apply mb-4 mt-0 text-base}
.addressbook-edit label{@apply mt-4 grid gap-2 text-sm}
.addressbook-placeholder{@apply max-w-[600px] p-5 text-sm leading-8 text-[var(--muted)] md:p-10}
.addressbook-placeholder h3{@apply text-[var(--ink)]}
.contact-profile-heading{@apply mb-6 flex items-center gap-3 md:gap-5}
.contact-profile-heading>div{@apply min-w-0}
.contact-profile-heading h3{@apply mb-0 mt-2 text-xl break-words}
.contact-profile-heading p{@apply mt-2 text-sm text-[var(--muted)]}
.contact-profile-avatar{@apply relative grid size-16 shrink-0 place-items-center rounded-2xl border-0 bg-[var(--soft)] p-0 text-2xl text-[var(--blue)] disabled:opacity-100 md:size-22}
.contact-profile-avatar:focus-visible,.contact-profile-avatar:not(:disabled):hover{@apply outline-2 outline-offset-4 outline-[var(--blue)]}
.contact-readonly-label{@apply text-[10px] font-bold tracking-wider text-[var(--muted)]}
.contact-details-list{@apply m-0}
.contact-details-list>div{@apply grid grid-cols-1 gap-2 border-t border-[var(--line)] py-4 md:grid-cols-[115px_minmax(0,1fr)] md:gap-4}
.contact-details-list dt{@apply text-xs text-[var(--muted)]}
.contact-details-list dd{@apply m-0 select-text break-words text-sm}
.contact-directory-note{@apply m-0 border-t border-[var(--line)] pt-4 text-xs leading-7 text-[var(--muted)]}
.addressbook-overlay.is-app{@apply static block bg-transparent p-0 backdrop-blur-none}
.is-app .addressbook-panel{@apply min-h-[calc(100dvh-260px)] max-h-none max-w-none shadow-none}
.is-app .addressbook-columns{@apply md:grid-cols-[minmax(260px,380px)_minmax(0,1fr)]}
.is-app .addressbook-list{@apply max-h-[40dvh] md:max-h-[65dvh]}
.is-app header{@apply border-b border-[var(--line)] pb-4}
.contact-photo-dialog{@apply max-h-[90dvh] w-[calc(100vw-24px)] max-w-[580px] overflow-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl}
.contact-photo-dialog::backdrop{@apply bg-black/70}
.contact-photo-content{@apply relative px-3 pb-4 pt-16 md:px-5}
.contact-photo-content img{@apply block max-h-[65dvh] w-full rounded-xl object-contain}
.contact-photo-content p{@apply mb-0 mt-4 break-words text-center}
.contact-photo-close{@apply absolute right-2 top-2 min-h-11 min-w-11 text-2xl}
@media(max-width:760px){
  .is-app .addressbook-columns,.addressbook-columns{@apply grid-cols-1}
  :deep(.addressbook-search input),:deep(.addressbook-edit input){@apply min-h-11 text-base}
  .contact-photo-dialog{@apply max-h-[calc(100dvh-24px)]}
}
:global(body:has(.contact-photo-dialog[open])){@apply overflow-hidden}
</style>
