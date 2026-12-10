<script setup lang="ts">
import {fileRoles,type FileRole} from '~~/shared/files-permissions'
const props=defineProps<{path:string}>(),emit=defineEmits<{close:[]}>()
type Data={path:string;actor:string;version:string;users:{id:string;name:string;email:string;transportBound:boolean}[];grants:{path:string;principal:string;role:FileRole;inherited:boolean}[];audit:{actor:string;target:string;before:FileRole|null;after:FileRole|null;created:string}[]}
const dialog=ref<HTMLDialogElement|null>(null),data=ref<Data|null>(null),busy=ref(false),loading=ref(false),error=ref(''),notice=ref(''),search=ref(''),person=ref(''),role=ref<FileRole|'remove'>('read'),confirming=ref(false)
const users=computed(()=>data.value?.users.filter(user=>(user.name+' '+user.email).toLowerCase().includes(search.value.toLowerCase()))||[])
const shownPeople=ref(12)
watch(search,()=>{shownPeople.value=12})
const actorUser=computed(()=>data.value?.users.find(user=>user.id===data.value?.actor))
const userById=(id:string)=>data.value?.users.find(user=>user.id===id)
const userByEmail=(email:string)=>data.value?.users.find(user=>user.email===email)
const roleDescriptions={read:'Consultar e baixar arquivos',write:'Criar, editar, mover e enviar à lixeira',manage:'Escrever e gerenciar quem tem acesso'}
const personName=(id:string)=>data.value?.users.find(user=>user.id===id)?.name||id
const selectedUser=computed(()=>data.value?.users.find(user=>user.id===person.value))
async function load(){loading.value=true;error.value='';try{data.value=await $fetch<Data>('/api/files/permissions',{query:{path:props.path},retry:0,timeout:20000})}catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível consultar as permissões.'}finally{loading.value=false}}
async function save(){
  if(!data.value||!person.value||busy.value)return
  busy.value=true;error.value='';notice.value=''
  try{
    await $fetch('/api/files/permissions',{method:'POST',retry:0,timeout:20000,body:{path:props.path,principal:person.value,role:role.value==='remove'?null:role.value,version:data.value.version,confirmed:true}})
    confirming.value=false;notice.value='Permissão registrada no Beta. O acesso continua sujeito ao vínculo SMB individual e às permissões do storage.';await load()
  }catch(e:any){confirming.value=false;error.value=e?.data?.statusMessage||'Resultado não confirmado. Atualize as permissões antes de repetir.'}
  finally{busy.value=false}
}
onMounted(()=>{dialog.value?.showModal();void load()})
onBeforeUnmount(()=>dialog.value?.close())
</script>
<template>
<Teleport to="body">
<dialog ref="dialog" class="files-permissions" aria-labelledby="files-permissions-title" @close="emit('close')" @cancel="event=>{if(busy)event.preventDefault()}">
  <header><div><span class="permission-eyebrow">PESSOAS E ACESSO</span><h2 id="files-permissions-title">Compartilhar com segurança</h2><p class="permission-path"><HubActionIcon name="access" /> {{path||'Início'}}</p></div><button class="permission-close" type="button" :disabled="busy" aria-label="Fechar permissões" @click="dialog?.close()"><HubActionIcon name="close" /></button></header>
  <div v-if="actorUser" class="permission-actor"><span class="permission-avatar"><HubAvatar :name="actorUser.name" :directory-id="actorUser.id" /></span><span><small>ALTERAÇÃO FEITA POR</small><strong>{{actorUser.name}}</strong></span><span class="permission-badge">Gerenciar acesso</span></div>
  <details class="permissions-scope"><summary>Permissões do Beta · conexão individual pendente</summary><p>As concessões não alteram as ACLs do storage. Nesta instalação, só Tiago pode usar a conexão Windows. Outras pessoas continuam bloqueadas até existir acesso SMB individual seguro.</p></details>
  <p v-if="error" class="permission-result" role="alert">{{error}}</p><p v-if="notice" class="permission-result" role="status">{{notice}}</p>
  <FilesSkeleton v-if="loading&&!data" :rows="3" label="Carregando permissões" />
  <template v-if="data">
    <form v-if="!confirming" @submit.prevent="confirming=true">
      <div class="permission-section-title"><h3>Quem pode acessar</h3><span>{{users.length}} pessoas</span></div>
      <label class="permission-search"><HubActionIcon name="access" /><input v-model="search" type="search" :disabled="busy" placeholder="Buscar por nome ou e-mail" aria-label="Buscar pessoa"></label>
      <fieldset class="permission-people"><legend class="permission-sr-only">Pessoa do diretório</legend><label v-for="user in users.slice(0,shownPeople)" :key="user.id" class="permission-person" :class="{'is-chosen':person===user.id,'is-owner':user.email==='tiago.martins@ntl.com.br'}"><input v-model="person" type="radio" name="permission-person" :value="user.id" :disabled="busy||loading||user.email==='tiago.martins@ntl.com.br'"><span class="permission-avatar"><HubAvatar :name="user.name" :directory-id="user.id" /></span><span class="permission-person-copy"><strong>{{user.name}}</strong><small>{{user.email}}</small></span><span v-if="person===user.id" class="permission-person-check" aria-hidden="true">✓</span><small v-else-if="user.email==='tiago.martins@ntl.com.br'">Proprietário</small></label><p v-if="!users.length">Nenhuma pessoa encontrada.</p><button v-if="users.length>shownPeople" type="button" :disabled="busy" @click="shownPeople+=12">Mostrar mais pessoas</button></fieldset>
      <h3>Nível de acesso</h3><fieldset class="permission-roles"><legend class="permission-sr-only">Permissão</legend><label v-for="(label,key) in fileRoles" :key="key" class="permission-role" :class="{'is-chosen':role===key}"><input v-model="role" type="radio" name="permission-role" :value="key" :disabled="busy||loading"><span class="permission-role-icon"><HubActionIcon :name="key==='manage'?'access':key==='write'?'edit':'file'" /></span><span><strong>{{label}}</strong><small>{{roleDescriptions[key]}}</small></span></label><label class="permission-remove-choice"><input v-model="role" type="radio" name="permission-role" value="remove" :disabled="busy||loading"> Remover concessão deste item</label></fieldset>
      <p v-if="selectedUser&&!selectedUser.transportBound" class="permission-pending"><strong>Acesso individual pendente.</strong> A concessão para {{selectedUser.name}} será registrada, sem liberar a conexão SMB desta instalação.</p>
      <button class="permission-primary" type="submit" :disabled="busy||loading||!person"><HubActionIcon name="access" /> Revisar alteração</button>
    </form>
    <section v-else class="permission-review" aria-label="Confirmar alteração de acesso"><h3>Revisar acesso</h3><div v-if="selectedUser" class="permission-actor"><span class="permission-avatar"><HubAvatar :name="selectedUser.name" :directory-id="selectedUser.id" /></span><span><strong>{{selectedUser.name}}</strong><small>{{selectedUser.email}}</small></span></div><p><strong>{{role==='remove'?'Remover a concessão específica':fileRoles[role]}}</strong> em {{path||'Início'}}.</p><p>Remover a concessão específica não remove acesso herdado. Exclusão definitiva continua restrita aos administradores.</p><p v-if="selectedUser&&!selectedUser.transportBound">O acesso SMB desta pessoa continuará bloqueado.</p><div class="permission-review-actions"><button type="button" :disabled="busy" @click="confirming=false">Voltar</button><button class="permission-primary" type="button" :disabled="busy" @click="save">{{busy?'Salvando…':'Confirmar alteração'}}</button></div></section>
    <section><div class="permission-section-title"><h3>Acesso atual</h3><span>{{data.grants.length}} concessões</span></div><ul class="permission-grants"><li v-for="grant in data.grants" :key="grant.path+grant.principal"><span class="permission-avatar"><HubAvatar :name="personName(grant.principal)" :directory-id="userById(grant.principal)?.id" /></span><span class="permission-person-copy"><strong>{{personName(grant.principal)}}</strong><small>{{grant.inherited?'Herdado de '+(grant.path||'Início'):'Neste item'}}</small></span><span class="permission-badge">{{fileRoles[grant.role]}}</span></li></ul><p class="permission-note">A concessão específica da pessoa prevalece sobre a herdada. O proprietário da conexão local é preservado.</p></section>
    <section><h3>Histórico de acesso</h3><p v-if="!data.audit.length" class="permission-note">As alterações de acesso aparecerão aqui.</p><ul class="permission-timeline"><li v-for="(event,index) in data.audit" :key="index"><span class="permission-avatar"><HubAvatar :name="userByEmail(event.actor)?.name||event.actor" :directory-id="userByEmail(event.actor)?.id" /></span><span><strong>{{userByEmail(event.actor)?.name||event.actor}}</strong><small>Alterou o acesso de {{userByEmail(event.target)?.name||event.target}}</small><span>{{event.before?fileRoles[event.before]:'Sem concessão própria'}} → {{event.after?fileRoles[event.after]:'Sem concessão própria'}}</span><time>{{new Date(event.created).toLocaleString('pt-BR')}}</time></span></li></ul></section>
  </template>
  <footer><button type="button" :disabled="busy||loading" @click="load"><HubActionIcon name="restore" /> Atualizar</button></footer>
</dialog>
</Teleport>
</template>
<style scoped>
.files-permissions{box-sizing:border-box;width:calc(100vw - 24px);max-width:760px;max-height:calc(100dvh - 24px);overflow:auto;border:1px solid var(--line);border-radius:18px;padding:20px;background:var(--surface);color:var(--ink);font:inherit}.files-permissions::backdrop{background:#0009}.files-permissions header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;background:none;padding:0;border:0}.files-permissions h2{margin:8px 0;font-size:25px}.files-permissions small{font-size:11px;color:var(--muted)}.files-permissions p{font-size:13px;line-height:1.7;overflow-wrap:anywhere}.files-permissions label{display:grid;gap:8px;margin:16px 0;font-size:13px}.files-permissions input,.files-permissions select{box-sizing:border-box;width:100%;min-width:0;min-height:46px;padding:10px;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:10px;font:inherit;font-size:16px}.files-permissions button{min-height:44px;padding:10px 16px;border:1px solid var(--line);border-radius:10px;color:var(--ink);background:var(--bg);font:inherit;cursor:pointer}.files-permissions button:disabled{opacity:.5;cursor:default}.files-permissions :focus-visible{outline:2px solid var(--blue);outline-offset:3px}.files-permissions section{border-top:1px solid var(--line);margin-top:24px;padding-top:12px}.files-permissions h3{font-size:16px}.files-permissions ul{list-style:none;padding:0;max-height:32dvh;overflow:auto}.files-permissions li{display:grid;gap:8px;padding:14px 0;border-bottom:1px solid var(--line);font-size:12px;overflow-wrap:anywhere}.files-permissions li span{color:var(--muted)}.files-permissions footer{display:flex;justify-content:flex-end;gap:12px;margin-top:24px}.permissions-scope{padding:14px;background:var(--soft);border-radius:10px}@media(min-width:761px){.files-permissions{padding:28px}}
</style>
<style scoped>
.files-permissions .permission-role.is-chosen,.files-permissions .permission-person.is-chosen{border-color:var(--blue);background:var(--soft)}
</style>

<style scoped>
.files-permissions{padding:20px;background:linear-gradient(145deg,var(--soft),var(--surface) 28%);animation:permissions-appear .22s ease-out}
.files-permissions header{align-items:flex-start;margin-bottom:22px}.permission-eyebrow{font-size:9px;font-weight:700;letter-spacing:1.5px;color:var(--blue)}.files-permissions h2{font-size:23px;letter-spacing:-.6px;margin:9px 0}
.permission-path{display:flex;align-items:center;gap:8px;margin:0;color:var(--muted)}
.files-permissions .permission-close{width:44px;height:44px;display:grid;place-items:center;flex:none;padding:0;border-radius:50%;background:none}
.permission-actor{display:flex;align-items:center;gap:12px;margin:16px 0;min-width:0}.permission-avatar{display:block;flex:none;width:40px;height:40px;border-radius:50%;background:var(--soft);color:var(--blue);font-size:12px}
.permission-actor>span:nth-child(2){flex:1;min-width:0}.permission-actor strong,.permission-actor small{display:block;overflow-wrap:anywhere}.permission-actor strong{font-size:13px;margin-top:4px}.permission-actor small{font-size:9px;letter-spacing:.6px}
.permission-badge{display:inline-flex;align-items:center;padding:6px 9px;border:1px solid var(--line);background:var(--soft);border-radius:7px;font-size:10px;color:var(--blue);line-height:1.5}
.permissions-scope{font-size:11px;color:var(--muted);background:none;border:1px solid var(--line);padding:12px;margin:20px 0}.permissions-scope summary{cursor:pointer;line-height:1.6}.permissions-scope p{font-size:12px;margin-bottom:0}
.permission-section-title{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:24px}.permission-section-title h3{margin:0}.permission-section-title>span{font-size:10px;color:var(--muted)}
.files-permissions .permission-search{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:0 12px;background:var(--bg);color:var(--muted)}.files-permissions .permission-search input{border:0;background:none;outline-offset:0;min-width:0}
.files-permissions fieldset{border:0;padding:0;margin:0;min-width:0}.permission-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.files-permissions .permission-people{max-height:250px;overflow:auto;border:1px solid var(--line);border-radius:14px;background:var(--bg);padding:6px}
.files-permissions .permission-person{position:relative;display:flex;align-items:center;gap:10px;padding:10px 8px;margin:0;border:1px solid transparent;border-radius:10px;cursor:pointer;transition:background .15s ease,border-color .15s ease}
.files-permissions .permission-person input,.files-permissions .permission-role input{position:absolute;width:1px;min-height:0;height:1px;opacity:0;pointer-events:none}
.permission-person:focus-within,.permission-role:focus-within{outline:2px solid var(--blue);outline-offset:-2px}
.permission-person:hover{background:var(--surface)}.permission-person.is-chosen,.permission-role.is-chosen{background:var(--soft);border-color:var(--blue)}
.permission-person-copy{min-width:0;flex:1}.permission-person-copy strong{font-size:12px;display:block;overflow-wrap:anywhere}.permission-person-copy small{display:block;font-size:10px;margin-top:5px;overflow-wrap:anywhere}.permission-person-check{color:var(--blue)}.permission-person.is-owner{opacity:.65;cursor:default}
.files-permissions .permission-roles{display:grid;gap:10px}.files-permissions .permission-role{display:flex;align-items:center;gap:12px;padding:14px;margin:0;border:1px solid var(--line);border-radius:12px;cursor:pointer;background:var(--bg);position:relative;transition:border-color .15s ease,background .15s ease}
.permission-role-icon{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;background:var(--soft);color:var(--blue);flex:none}.permission-role strong{display:block;font-size:13px}.permission-role small{display:block;line-height:1.6;margin-top:4px;font-size:10px}
.files-permissions .permission-remove-choice{display:flex;align-items:center;gap:10px;margin:8px 0;font-size:12px;color:var(--muted)}.files-permissions .permission-remove-choice input{width:18px;min-height:18px;height:18px;flex:none;accent-color:var(--blue)}
.files-permissions .permission-primary{display:inline-flex;align-items:center;justify-content:center;gap:10px;width:100%;background:var(--blue);border-color:transparent;color:var(--bg);font-size:13px;font-weight:600;border-radius:12px;min-height:48px}
.permission-pending,.permission-note{color:var(--muted);font-size:11px!important}.permission-result{padding:14px;background:var(--soft);border-radius:12px}
.files-permissions .permission-grants li{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.files-permissions .permission-grants .permission-person-copy{flex:1;min-width:90px}
.files-permissions .permission-timeline li{display:flex;align-items:flex-start;gap:12px}.permission-timeline li>span:last-child{display:grid;gap:6px;min-width:0}.permission-timeline strong{font-size:12px}.permission-timeline span,.permission-timeline small,.permission-timeline time{font-size:10px;line-height:1.6;overflow-wrap:anywhere}
.permission-review-actions{display:flex;align-items:center;gap:12px}.permission-review-actions .permission-primary{width:auto;flex:1}.files-permissions footer button{display:inline-flex;align-items:center;gap:8px}
@media(min-width:761px){.files-permissions{padding:30px;max-width:700px}.files-permissions h2{font-size:27px}.permission-role small{font-size:11px}.permission-person-copy strong{font-size:13px}}
@keyframes permissions-appear{from{opacity:0;transform:translateY(10px) scale(.99)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.files-permissions{animation:none}.files-permissions .permission-role,.files-permissions .permission-person{transition:none}}
:global(html[data-reduced-motion="true"]) .files-permissions,:global(html[data-mail-animations="false"]) .files-permissions{animation:none}
:global(html[data-reduced-motion="true"]) .permission-role,:global(html[data-reduced-motion="true"]) .permission-person,:global(html[data-mail-animations="false"]) .permission-role,:global(html[data-mail-animations="false"]) .permission-person{transition:none}
</style>
