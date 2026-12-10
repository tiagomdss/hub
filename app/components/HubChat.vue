<script setup lang="ts">
import {canMarkChatRead,type ChatRoom,type ChatMessage} from '~~/shared/chat'
const props=defineProps<{active:boolean;targetRoom?:string}>()
const emit=defineEmits<{opened:[]}>()
const realtime=useChatRealtime()
const modules=useHubModules()
const section=ref<'direct'|'groups'|'calls'>('direct')
function switchSection(value:'direct'|'groups'|'calls'){if(value==='calls'&&!modules.calls)return;section.value=value;selected.value='';messages.value=[];showNew.value=false;sequence++}
const sectionTitle=computed(()=>section.value==='groups'?'Grupos':section.value==='calls'?'Chamadas':'Conversas')
const readMarkers=new Map<string,string>()
const {active:call,start:startChatCall}=useChatCalls()
function startCall(video:boolean){if(room.value&&!call.value)void startChatCall(room.value.id,room.value.title,video)}
const {confirm}=useHubDialog()
type Contact={id:string;name:string;email:string}
const rooms=ref<ChatRoom[]>([]),contacts=ref<Contact[]>([]),me=ref(''),selected=ref(''),messages=ref<ChatMessage[]>([])
const loading=ref(false),sending=ref(false),creating=ref(false),showNew=ref(false),query=ref(''),peopleSearch=ref(''),group=ref(false),title=ref(''),members=ref<string[]>([]),error=ref('')
const drafts=reactive<Record<string,string>>({}),outbox=reactive<Record<string,{id:string;text:string;created:string;phase:'sending'|'uncertain'}>>({})
const creation=ref<{action:string;id:string;kind:string;title:string;members:string[]}|null>(null)
const history=ref<HTMLElement>(),room=computed(()=>rooms.value.find(r=>r.id===selected.value))
const timeline=computed<ChatMessage[]>(()=>{const pending=outbox[selected.value];return pending&&!messages.value.some(m=>m.id===pending.id)?[...messages.value,{id:pending.id,sender:me.value,name:'Você',body:pending.text,created:pending.created,pending:pending.phase}]:messages.value})
const filtered=computed(()=>rooms.value.filter(r=>r.kind===(section.value==='groups'?'group':'direct')&&r.title.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())))
const people=computed(()=>contacts.value.filter(c=>(c.name+' '+c.email).toLocaleLowerCase().includes(peopleSearch.value.toLocaleLowerCase())))
let sequence=0,destroyed=false
const initials=(name:string)=>name.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()
const time=(value:string)=>new Date(value).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})
function problem(e:any){return e?.data?.statusMessage||'Não foi possível confirmar a operação. Confira a conexão e tente novamente.'}
async function refresh(){
  const ticket=++sequence,id=selected.value
  try{
    const data=await $fetch<{me:string;rooms:ChatRoom[];contacts:Contact[]}>('/api/chat',{retry:0,timeout:20000})
    if(destroyed||ticket!==sequence)return
    rooms.value=data.rooms;contacts.value=data.contacts;me.value=data.me
    if(id)section.value=data.rooms.find(r=>r.id===id)?.kind==='group'?'groups':'direct'
    if(id){
      const data=await $fetch<{messages:ChatMessage[]}>('/api/chat',{query:{room:id},retry:0,timeout:20000})
      if(destroyed||ticket!==sequence||id!==selected.value)return
      const changed=data.messages.at(-1)?.id!==messages.value.at(-1)?.id,nearBottom=!history.value||history.value.scrollHeight-history.value.scrollTop-history.value.clientHeight<100
      messages.value=data.messages
      const pending=outbox[id]
      if(pending&&data.messages.some(m=>m.id===pending.id&&m.sender===me.value&&m.body===pending.text)){delete outbox[id];drafts[id]=''}
      if(changed&&nearBottom){await nextTick();history.value?.scrollTo({top:history.value.scrollHeight})}
      if(nearBottom){await nextTick();await markRead()}
    }
    error.value=''
  }catch(e){if(!destroyed&&ticket===sequence)error.value=problem(e)}
}
watch(()=>[props.active,props.targetRoom] as const,([active,target])=>{sequence++;if(active){if(target){void choose(target);emit('opened')}else void refresh()}},{immediate:true})
watch(realtime.revision,()=>{if(props.active)void refresh()})
onBeforeUnmount(()=>{destroyed=true;sequence++})
function checkVisibleRead(){if(props.active&&document.visibilityState==='visible'){void refresh();void markRead()}}
onMounted(()=>{window.addEventListener('focus',checkVisibleRead);document.addEventListener('visibilitychange',checkVisibleRead)})
onBeforeUnmount(()=>{window.removeEventListener('focus',checkVisibleRead);document.removeEventListener('visibilitychange',checkVisibleRead)})
async function markRead(){
  const id=selected.value,last=messages.value.at(-1)?.id
  const container=history.value,rect=container?.getBoundingClientRect()
  const atBottom=!!container&&container.scrollHeight-container.scrollTop-container.clientHeight<3&&!!rect&&rect.bottom<=window.innerHeight&&rect.bottom>0
  if(!canMarkChatRead({active:props.active,visible:document.visibilityState==='visible',focused:document.hasFocus(),atBottom})||!id||!last||readMarkers.get(id)===last)return
  readMarkers.set(id,last)
  try{await $fetch('/api/chat/read',{method:'POST',retry:0,timeout:10000,body:{room:id,message:last}});realtime.refresh()}
  catch{readMarkers.delete(id)}
}
async function choose(id:string){section.value=rooms.value.find(r=>r.id===id)?.kind==='group'?'groups':'direct';selected.value=id;messages.value=[];showNew.value=false;loading.value=true;await refresh();loading.value=false;await nextTick();history.value?.scrollTo({top:history.value.scrollHeight});await markRead()}
async function send(){
  const id=selected.value;if(!id||sending.value)return
  const text=drafts[id]?.trim();if(!outbox[id]&&!text)return
  const pending=outbox[id]||(outbox[id]={id:crypto.randomUUID(),text:text!,created:new Date().toISOString(),phase:'sending'})
  pending.phase='sending'
  sending.value=true
  await nextTick();history.value?.scrollTo({top:history.value.scrollHeight})
  try{
    const saved=await $fetch<{id:string;created:string}>('/api/chat',{method:'POST',retry:0,timeout:20000,body:{action:'send',room:id,id:pending.id,text:pending.text}})
    if(selected.value===id&&!messages.value.some(m=>m.id===saved.id))messages.value.push({id:saved.id,sender:me.value,name:'Você',body:pending.text,created:saved.created})
    delete outbox[id];drafts[id]='';await refresh()
  }catch(e){if(outbox[id]){outbox[id]!.phase='uncertain';error.value=problem(e);void confirm('O envio ainda não foi confirmado. Use “Tentar novamente”: o mesmo identificador evita duplicar a mensagem.',{title:'Envio não confirmado',confirmLabel:'Entendi'})}}
  finally{sending.value=false}
}
async function create(){
  if(creating.value)return
  const request=creation.value||(creation.value={action:'create',id:crypto.randomUUID(),kind:group.value?'group':'direct',title:title.value,members:[...members.value]})
  creating.value=true
  try{
    const data=await $fetch<{id:string}>('/api/chat',{method:'POST',retry:0,timeout:20000,body:request})
    creation.value=null;members.value=[];title.value='';await refresh();await choose(data.id)
  }catch(e){error.value=problem(e);const status=(e as any)?.statusCode;if(status>=400&&status<500)creation.value=null;void confirm(error.value,{title:'Conversa não confirmada',confirmLabel:'Entendi'})}
  finally{creating.value=false}
}
async function newConversation(){if(creation.value&&!await confirm('A criação anterior não foi confirmada. Confira a lista antes de iniciar outra conversa.',{title:'Conferir conversa',confirmLabel:'Recomeçar'}))return;creation.value=null;showNew.value=true;selected.value='';group.value=section.value==='groups';if(section.value==='calls')section.value='direct';members.value=[]}
</script>

<template>
  <main class="hub-chat" :class="{'has-conversation':!!selected,'show-calls':section==='calls'}" aria-label="Chat Hub">
    <aside class="chat-sidebar">
      <nav class="chat-sections" aria-label="Áreas do chat"><button :aria-current="section==='direct'?'page':undefined" @click="switchSection('direct')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11a9 9 0 0 1-9 9H4l-2 2V11a9 9 0 1 1 19 0Z"/><path d="M7 9h10M7 13h7"/></svg>Conversas</button><button :aria-current="section==='groups'?'page':undefined" @click="switchSection('groups')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 3 5v2"/></svg>Grupos</button><button v-if="modules.calls" :aria-current="section==='calls'?'page':undefined" @click="switchSection('calls')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 2-2 3-4 2C9 19 5 15 3 7c-1-2 0-4 2-4Z"/></svg>Chamadas</button></nav>
      <div class="chat-sidebar-heading"><div><span class="chat-eyebrow">CONEXÕES QUE APROXIMAM</span><h1>{{sectionTitle}}<span>.</span></h1></div><button v-if="section!=='calls'" class="chat-new" aria-label="Nova conversa" title="Nova conversa" @click="newConversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></div>
      <label v-if="section!=='calls'" class="chat-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input v-model="query" placeholder="Buscar conversa" aria-label="Buscar conversa"></label>
      <div v-if="section!=='calls'" class="chat-list-heading"><strong>{{sectionTitle+(realtime.status.value==='connected'?' · Em tempo real':' · Reconectando')}}</strong><button class="chat-refresh" @click="refresh();realtime.refresh()">Atualizar</button></div>
      <div v-if="section!=='calls'" class="chat-room-list"><button v-for="item in filtered" :key="item.id" class="chat-room" :class="{selected:selected===item.id}" @click="choose(item.id)"><span class="chat-avatar" :class="{group:item.kind==='group'}"><HubAvatar :name="item.title" :directory-id="item.avatarId" /></span><span class="chat-room-copy"><strong>{{item.title}}</strong><small>{{item.preview||'Comece a conversa'}}</small></span><time>{{time(item.updated)}}</time></button><p v-if="!filtered.length" class="chat-list-empty">{{query?'Nenhuma conversa encontrada.':section==='groups'?'Crie um grupo de trabalho para reunir sua equipe.':'Escolha alguém da equipe para conversar.'}}</p></div>
      <p v-if="section==='calls'" class="chat-call-summary">Seu histórico de chamadas de áudio e vídeo fica salvo aqui, mesmo depois de fechar o Hub.</p>
    </aside>
    <section class="chat-stage">
      <p v-if="error" class="chat-error" role="alert">{{error}} <button @click="refresh">Atualizar</button></p>
      <HubChatCallHistory v-if="section==='calls'" @open="choose" />
      <form v-else-if="showNew" class="chat-create" @submit.prevent="create">
        <span class="chat-eyebrow">UM NOVO PONTO DE ENCONTRO</span><h2>{{group?'Seu grupo de trabalho':'Com quem vamos conversar?'}}</h2><p>Encontre pessoas no diretório corporativo da NTL.</p>
        <fieldset :disabled="!!creation||creating"><legend>Tipo de conversa</legend><div class="chat-types"><button type="button" :aria-pressed="!group" @click="group=false;members=[]">Conversa individual</button><button type="button" :aria-pressed="group" @click="group=true;members=[]">Grupo de trabalho</button></div><label v-if="group" class="chat-field">Nome do grupo<input v-model="title" maxlength="100" required placeholder="Ex.: Equipe de operações"></label><label class="chat-field">Buscar pessoa<input v-model="peopleSearch" placeholder="Nome ou e-mail"></label><div class="chat-people"><label v-for="person in people" :key="person.id"><input v-if="group" v-model="members" type="checkbox" :value="person.id"><input v-else type="radio" name="chat-person" :checked="members[0]===person.id" @change="members=[person.id]"><span class="chat-avatar"><HubAvatar :name="person.name" :directory-id="person.id" /></span><span><strong>{{person.name}}</strong><small>{{person.email}}</small></span></label></div></fieldset>
        <div class="chat-create-actions"><button type="button" :disabled="creating" @click="showNew=false">Voltar</button><button class="chat-primary" :disabled="creating||!members.length||group&&!title.trim()">{{creating?'Criando…':creation?'Tentar novamente':'Iniciar conversa'}}</button></div>
      </form>
      <template v-else-if="room">
        <div class="chat-conversation-heading"><button class="chat-back" aria-label="Voltar às conversas" @click="selected=''">←</button><span class="chat-avatar"><HubAvatar :name="room.title" :directory-id="room.avatarId" /></span><div><h2>{{room.title}}</h2><small>{{room.kind==='group'?'Grupo de trabalho':'Conversa individual'}} · NTL</small></div><div v-if="modules.calls" class="chat-call-buttons"><button :disabled="!!call" title="Chamada de áudio" aria-label="Chamada de áudio" @click="startCall(false)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 2-2 3-4 2C9 19 5 15 3 7c-1-2 0-4 2-4Z"/></svg></button><button :disabled="!!call" title="Chamada de vídeo" aria-label="Chamada de vídeo" @click="startCall(true)"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="12" height="14" rx="3"/><path d="m15 10 6-4v12l-6-4"/></svg></button></div></div>
        <div ref="history" class="chat-history" aria-label="Histórico da conversa" :aria-busy="loading" @scroll.passive="markRead" @focusin="markRead">
          <p class="chat-history-note">Exibindo até as 100 mensagens mais recentes.</p><p v-if="loading" role="status" class="chat-history-note">Carregando conversa…</p>
          <TransitionGroup :key="selected" name="chat-bubble" tag="div" class="chat-message-stream" :css="!loading">
            <article v-for="message in timeline" :key="message.id" class="chat-message" :class="{mine:message.sender===me,pending:!!message.pending}"><strong v-if="message.sender!==me">{{message.name}}</strong><p>{{message.body}}</p><div class="chat-message-meta"><time :datetime="message.created" :title="new Date(message.created).toLocaleString('pt-BR')">{{time(message.created)}}</time><ChatMessageStatus v-if="message.sender===me" :message="message" @retry="send" /></div></article>
          </TransitionGroup>
          <p v-if="!loading&&!timeline.length" class="chat-history-note">Diga um olá. Esta conversa ainda está em branco.</p>
        </div>
        <form class="chat-compose" @submit.prevent="send"><label class="sr-only" for="chat-message">Mensagem</label><textarea id="chat-message" v-model="drafts[selected]" :disabled="sending||!!outbox[selected]" maxlength="8000" rows="2" placeholder="Escreva sua mensagem…" @keydown.enter.exact.prevent="!$event.isComposing&&send()"></textarea><button class="chat-primary" :disabled="sending||!outbox[selected]&&!drafts[selected]?.trim()" :aria-label="outbox[selected]?'Tentar enviar novamente':'Enviar mensagem'"><span>{{sending?'Enviando…':outbox[selected]?'Tentar novamente':'Enviar'}}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 9-18 9 4-9-4-9ZM7 12h14"/></svg></button><small>Enter envia · Shift+Enter quebra a linha · {{realtime.status.value==='connected'?'Atualização em tempo real':'Tempo real desconectado; use Atualizar'}}</small></form>
      </template>
      <div v-else class="chat-welcome"><div class="chat-welcome-art"><svg viewBox="0 0 120 100" aria-hidden="true"><rect x="12" y="14" width="70" height="50" rx="17"/><path d="M28 64v15l20-15M30 34h33M30 45h23"/><rect x="66" y="49" width="42" height="30" rx="11"/><path d="m92 79 8 10v-12"/></svg></div><span class="chat-eyebrow">SUA EQUIPE, MAIS PERTO</span><h2>Boas conversas.<br>Grandes conexões.</h2><p>Um espaço para trocar ideias, tirar dúvidas e fazer o trabalho acontecer. Sem perder o fio da conversa.</p><button class="chat-primary" @click="newConversation">Começar uma conversa <span aria-hidden="true">→</span></button><small>Ambiente local · Sem conexão com o Nextcloud</small></div>
    </section>
  </main>
</template>

<style scoped>
.chat-sections{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:12px 12px 0}.chat-sections button{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:8px;padding:12px 4px;font-size:10px;border:1px solid transparent;background:none;min-height:64px;border-radius:12px;color:var(--muted)}.chat-sections svg{display:block;width:20px;height:20px;flex-shrink:0}.chat-sections button[aria-current=page]{background:var(--soft);border-color:var(--line);color:var(--blue);font-weight:700}.chat-call-summary{font-size:13px;color:var(--muted);padding:0 24px;line-height:1.9}.show-calls .chat-pilot{margin-top:auto}@media(max-width:700px){.hub-chat.show-calls{grid-template-rows:auto minmax(0,1fr)}.hub-chat.show-calls .chat-stage{display:flex}.show-calls .chat-sidebar-heading,.show-calls .chat-call-summary,.show-calls .chat-pilot{display:none}.show-calls .chat-sections{padding-bottom:12px}.show-calls .chat-sidebar{border-bottom:1px solid var(--line)}}
.chat-new{display:grid;place-items:center;padding:0;flex-shrink:0;line-height:1}.chat-new svg,.chat-search svg,.chat-primary svg,.chat-call-buttons svg{display:block;flex-shrink:0;margin:0}.chat-search input{align-self:center;margin:0;line-height:1.5}
.chat-call-buttons{display:flex;gap:8px;margin-left:auto}.chat-call-buttons button{display:grid;place-items:center;width:44px;height:44px;padding:10px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--blue)}.chat-call-buttons button:disabled{opacity:.5;cursor:not-allowed}.chat-call-buttons svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7}
.chat-refresh{border:0;background:none;color:var(--blue);font-size:10px;padding:0 5px}
.chat-message-stream{display:flex;flex-direction:column;align-items:flex-start;gap:10px;width:100%}.chat-message.pending{border-style:dashed}.chat-message-meta{display:flex;gap:9px;align-items:center;justify-content:flex-end;flex-wrap:wrap}.chat-bubble-enter-active{transition:opacity 220ms ease,transform 220ms cubic-bezier(.2,.7,.2,1)}.chat-bubble-enter-from{opacity:0;transform:translate(-7px,12px) scale(.97)}.chat-bubble-enter-from.mine{transform:translate(7px,12px) scale(.97)}@media(prefers-reduced-motion:reduce){.chat-bubble-enter-active{transition:none}}
</style>

<style scoped>
.hub-chat{--chat-accent:var(--blue);display:grid;grid-template-columns:340px minmax(0,1fr);height:calc(100dvh - 155px);min-height:480px;margin:12px;border:1px solid var(--line);border-radius:18px;overflow:hidden;background:var(--surface);color:var(--ink)}.hub-chat button:focus-visible,.hub-chat input:focus-visible,.hub-chat textarea:focus-visible{outline:2px solid var(--blue);outline-offset:3px}.chat-sidebar{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line);background:var(--surface)}.chat-sidebar-heading{padding:28px 22px 18px;display:flex;align-items:center;justify-content:space-between}.chat-eyebrow{font-size:9px;font-weight:700;letter-spacing:1.8px;color:var(--muted)}.chat-sidebar h1{font-family:Manrope,sans-serif;font-size:28px;letter-spacing:-1.2px;margin:10px 0}.chat-sidebar h1 span{color:var(--blue)}.chat-new{width:44px;height:44px;border-radius:14px;background:var(--soft);border:1px solid var(--line);color:var(--blue)}.chat-new svg,.chat-search svg,.chat-primary svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7}.chat-search{display:flex;gap:10px;align-items:center;margin:0 22px 20px;padding:12px;background:var(--bg);border:1px solid var(--line);border-radius:12px;color:var(--muted)}.chat-search input{min-width:0;width:100%;border:0;background:transparent;color:var(--ink);font-size:13px}.chat-list-heading{padding:0 24px 14px;display:flex;justify-content:space-between;font-size:11px;color:var(--muted)}.chat-room-list{flex:1;overflow:auto;padding:0 10px}.chat-room{width:100%;display:flex;gap:12px;align-items:center;border:1px solid transparent;border-radius:13px;padding:15px 12px;background:transparent;text-align:left;margin-bottom:4px}.chat-room.selected{background:var(--soft);border-color:var(--line)}.chat-avatar{display:grid;place-items:center;flex-shrink:0;width:43px;height:43px;border-radius:15px;background:var(--soft);color:var(--blue);font-size:13px;font-weight:700;border:1px solid var(--line)}.chat-avatar.group{border-radius:50%}.chat-room-copy{display:grid;gap:7px;min-width:0;flex:1}.chat-room-copy strong{font-size:13px}.chat-room-copy small{font-size:11px;color:var(--muted)}.chat-room-copy>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chat-room time{font-size:10px;align-self:flex-start;padding-top:3px;color:var(--muted)}.chat-list-empty{padding:25px 15px;font-size:13px;line-height:1.8;color:var(--muted)}.chat-pilot{display:flex;gap:12px;align-items:center;padding:19px 24px;border-top:1px solid var(--line)}.chat-pilot>span{width:7px;height:7px;border-radius:50%;background:var(--blue)}.chat-pilot>div{display:grid;gap:5px}.chat-pilot strong{font-size:11px}.chat-pilot small{font-size:10px;color:var(--muted)}.chat-stage{display:flex;flex-direction:column;min-width:0;min-height:0;background:radial-gradient(ellipse at 90% 10%,var(--soft),transparent 65%),var(--bg)}.chat-welcome{margin:auto;text-align:center;padding:40px;max-width:560px}.chat-welcome-art{width:150px;margin:0 auto 20px;color:var(--blue)}.chat-welcome-art svg{width:100%;fill:var(--surface);stroke:currentColor;stroke-width:1.5}.chat-welcome h2{font:700 clamp(27px,3vw,42px)/1.2 Manrope,sans-serif;letter-spacing:-1.6px;margin:20px 0}.chat-welcome p{font-size:14px;line-height:1.9;color:var(--muted);margin-bottom:28px}.chat-primary{background:var(--blue);color:#fff;border:0;border-radius:12px;padding:14px 20px;display:inline-flex;align-items:center;justify-content:center;gap:20px;min-height:44px}.chat-primary:disabled{opacity:.55;cursor:not-allowed}.chat-welcome>small{display:block;font-size:10px;color:var(--muted);margin-top:26px}.chat-error{font-size:12px;line-height:1.7;padding:12px 20px;margin:0;border-bottom:1px solid var(--line);background:var(--soft)}.chat-error button{margin-left:10px}.chat-create{max-width:650px;width:100%;margin:0 auto;padding:35px;overflow:auto}.chat-create h2{font:700 25px Manrope,sans-serif;margin:15px 0}.chat-create>p{font-size:13px;color:var(--muted);line-height:1.8}.chat-create fieldset{border:0;padding:0;margin:25px 0}.chat-create legend{font-size:12px;margin-bottom:12px}.chat-types{display:flex;gap:10px;margin-bottom:24px}.chat-types button{flex:1;padding:13px;border-radius:10px;background:var(--surface);border:1px solid var(--line);font-size:12px}.chat-types button[aria-pressed=true]{background:var(--soft);border-color:var(--blue);color:var(--blue)}.chat-field{display:grid;gap:9px;font-size:12px;margin:20px 0}.chat-field input{width:100%;padding:13px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}.chat-people{max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--surface)}.chat-people label{display:flex;align-items:center;gap:12px;padding:12px;cursor:pointer;border-bottom:1px solid var(--line)}.chat-people input{width:16px;height:16px;flex:0 0 16px;accent-color:var(--blue);margin:0}.chat-people label>span:last-child{display:grid;gap:5px;min-width:0}.chat-people strong{font-size:12px}.chat-people small{font-size:11px;color:var(--muted);overflow-wrap:anywhere}.chat-create-actions{display:flex;justify-content:flex-end;gap:12px}.chat-create-actions>button:first-child{border:1px solid var(--line);background:var(--surface);padding:12px 20px;border-radius:12px}.chat-conversation-heading{display:flex;gap:13px;align-items:center;padding:18px 25px;border-bottom:1px solid var(--line);background:var(--surface)}.chat-conversation-heading h2{font-size:15px;margin:0 0 6px}.chat-conversation-heading small{font-size:11px;color:var(--muted)}.chat-call-note{margin-left:auto;font-size:10px;color:var(--muted)}.chat-back{display:none}.chat-history{flex:1;overflow:auto;display:flex;flex-direction:column;align-items:flex-start;padding:20px 30px;gap:10px}.chat-history-note{align-self:center;color:var(--muted);font-size:10px;text-align:center;line-height:1.8}.chat-message{max-width:78%;background:var(--surface);border:1px solid var(--line);border-radius:4px 16px 16px;padding:13px 16px;min-width:110px;box-shadow:0 2px 5px #00000004}.chat-message.mine{align-self:flex-end;background:var(--soft);border-radius:16px 4px 16px 16px}.chat-message>strong{font-size:11px;color:var(--blue)}.chat-message p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.65;margin:4px 0 7px}.chat-message time{display:block;text-align:right;font-size:9px;color:var(--muted)}.chat-compose{border-top:1px solid var(--line);padding:16px 24px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;background:var(--surface)}.chat-compose textarea{resize:vertical;max-height:160px;min-height:55px;border:1px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);padding:13px;font:inherit;font-size:13px}.chat-compose small{grid-column:1/-1;font-size:9px;color:var(--muted)}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}@media(max-width:950px){.hub-chat{grid-template-columns:280px minmax(0,1fr)}.chat-call-note{display:none}}@media(max-width:700px){.hub-chat{grid-template-columns:1fr;margin:6px;height:calc(100dvh - 150px)}.chat-sidebar{border:0}.chat-stage{display:none}.hub-chat.has-conversation .chat-sidebar{display:none}.hub-chat.has-conversation .chat-stage{display:flex}.hub-chat:has(.chat-create) .chat-sidebar{display:none}.hub-chat:has(.chat-create) .chat-stage{display:flex}.chat-back{display:block;border:0;background:none;padding:10px}.chat-conversation-heading{padding:12px}.chat-history{padding:15px}.chat-message{max-width:90%}.chat-compose{padding:12px}.chat-create{padding:23px}}
</style>
