<script setup lang="ts">
import {displayPersonName} from '~~/shared/person-name'
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
type Message={bodyWarning?:string;calendarInvite?:boolean;id:string;subject:string;sender:string;date:number;snippet?:string;text?:string;html?:string;blockedImages?:number;remoteAllowed?:boolean;from?:{name:string;address:string}[];to?:{name:string;address:string}[];cc?:{name:string;address:string}[];attachments?:{part:string;name:string;size:number}[]}
const props=defineProps<{messages:Message[];folders:{id:string;name:string}[];sourceFolder?:string;busy:boolean;more:boolean;showClose?:boolean}>()
const {preferences}=useMailPreferences()
const emit=defineEmits<{more:[];changed:[warning?:string,action?:string];close:[];read:[id:string];compose:[mode:'reply'|'replyAll'|'forward',message:Message]}>()
const expanded=ref<string[]>([]),cache=ref<Record<string,Message>>({}),loading=ref<string[]>([]),errors=ref<Record<string,string>>({}),plain=ref<string[]>([])
let alive=true
onBeforeUnmount(()=>{alive=false})
const date=(value:number)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(value)
async function fetchMessage(id:string,remote=false){
  if(loading.value.includes(id))return
  loading.value.push(id);errors.value[id]=''
  try{const message=await $fetch<Message>(remote?'/api/mail/message':'/api/mail/open',{method:remote?'GET':'POST',retry:0,query:{id,remote:remote||preferences.value.remoteImages?'1':'0'}});if(alive){cache.value[id]=message;if(!remote)emit('read',id)}}
  catch(e:any){if(alive)errors.value[id]=e?.data?.statusMessage||'Não foi possível carregar a mensagem.'}
  finally{if(alive)loading.value=loading.value.filter(item=>item!==id)}
}
function toggle(id:string){
  if(expanded.value.includes(id))expanded.value=expanded.value.filter(item=>item!==id)
  else{expanded.value.push(id);if(!cache.value[id])void fetchMessage(id)}
}
watch(()=>props.messages[0]?.id,id=>{if(id&&!expanded.value.length)toggle(id)},{immediate:true})
async function allowImages(id:string){if(await confirmDialog('Carregar imagens externas pode informar seu IP e a abertura ao remetente. Permitir nesta mensagem?'))void fetchMessage(id,true)}
function documentFor(message:Message){
  const remote=message.remoteAllowed?' https:':''
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self'${remote}; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; font-src 'none'; form-action 'none'; base-uri 'none'"><style>body{font:16px/1.7 sans-serif;color:#20334a;background:#fff;margin:20px;overflow-wrap:anywhere}img,table{max-width:100%;height:auto}pre{white-space:pre-wrap}a{color:#1556cf}</style></head><body>${message.html||''}</body></html>`
}
const { downloading, downloadAttachment } = useMailAttachmentDownload()
const attachmentUrl=(id:string,part:string)=>`/api/mail/attachment?id=${encodeURIComponent(id)}&part=${encodeURIComponent(part)}`
</script>
<template>
  <section class="thread-reader w-full min-w-0" aria-label="Conversa agrupada">
    <header class="thread-heading mb-2 flex flex-wrap items-start justify-between gap-4 [&_small]:text-[10px] [&_small]:tracking-[1.5px] [&_small]:text-(--muted) [&_h2]:my-1! [&_h2]:text-[clamp(1.125rem,1.45vw,1.25rem)]! [&_h2]:[overflow-wrap:anywhere] [&_p]:text-xs [&_p]:text-(--muted)"><div><small>CONVERSA</small><h2>{{messages[0]?.subject||'Carregando conversa...'}}</h2><p>Mais recentes primeiro · inclui respostas de outras pastas.</p></div><div class="flex"><UTooltip text="Recolher todas"><UButton type="button" color="neutral" variant="ghost" icon="i-lucide-fold-vertical" class="size-11 justify-center" aria-label="Recolher todas" :disabled="!expanded.length" @click="expanded=[]" /></UTooltip><UButton v-if="showClose" type="button" color="neutral" variant="ghost" icon="i-lucide-x" class="hidden min-[1001px]:inline-flex size-11 justify-center" aria-label="Fechar conversa" title="Fechar conversa" @click="emit('close')" /></div></header>
    <article v-for="item in messages" :key="item.id" class="thread-message mb-2.5 overflow-hidden rounded-xl border bg-(--surface) transition-colors motion-reduce:transition-none" :class="expanded.includes(item.id)?'is-open border-(--blue)':'border-(--line)'">
      <UButton type="button" color="neutral" variant="outline" class="thread-toggle w-full! flex-wrap! justify-start! gap-2! rounded-none! border-0! bg-transparent! p-3! text-left! text-(--ink)! ring-0! min-[761px]:flex-nowrap! min-[761px]:gap-3! min-[761px]:px-3! min-[761px]:py-2! focus-visible:outline-2! focus-visible:outline-offset-[-3px]! focus-visible:outline-(--blue)!" :aria-expanded="expanded.includes(item.id)" :aria-controls="'thread-body-'+item.id" @click="toggle(item.id)"><UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 transition-transform duration-[220ms] motion-reduce:transition-none" :class="{'rotate-90':expanded.includes(item.id)}" aria-hidden="true" /><span class="thread-avatar grid size-[34px] shrink-0 place-items-center rounded-full bg-(--soft) text-[11px] text-(--blue)">{{item.sender.slice(0,2).toUpperCase()}}</span><span class="thread-summary grid min-w-0 flex-1 gap-[5px] [&_strong]:text-[13px] [&>span]:truncate [&>span]:text-xs [&>span]:text-(--muted) [&_small]:truncate [&_small]:text-xs [&_small]:text-(--muted)"><strong>{{displayPersonName(item.sender)}}</strong><span>{{item.subject}}</span><small v-if="!expanded.includes(item.id)">{{item.snippet}}</small></span><time class="ml-[58px] whitespace-nowrap text-[11px] text-(--muted) min-[761px]:ml-0">{{date(item.date)}}</time></UButton>
      <div class="thread-expansion grid transition-[grid-template-rows] duration-[240ms] ease-in-out motion-reduce:transition-none" :class="expanded.includes(item.id)?'is-open grid-rows-[1fr]':'grid-rows-[0fr]'" :inert="!expanded.includes(item.id)" :aria-hidden="!expanded.includes(item.id)"><div class="min-h-0 overflow-hidden"><section :id="'thread-body-'+item.id" class="thread-body border-t border-(--line) px-3 pb-4 min-[761px]:px-5 min-[761px]:pb-5" :aria-label="'Mensagem de '+item.sender">
        <p v-if="loading.includes(item.id)" role="status">Carregando mensagem...</p><p v-if="errors[item.id]" role="alert">{{errors[item.id]}} <UButton type="button" color="neutral" variant="outline" @click="fetchMessage(item.id)">Tentar novamente</UButton></p>
        <template v-if="cache[item.id]">
          <div class="mb-2 flex flex-wrap items-start justify-between gap-x-3 border-b border-(--line) py-1">
            <details class="thread-addresses min-w-0 flex-1 text-xs text-(--muted) [overflow-wrap:anywhere] [&_summary]:min-h-11 [&_summary]:cursor-pointer [&_summary]:py-3">
              <summary>Remetente e destinatários</summary>
              <p>De: {{cache[item.id]!.from?.map(a=>a.address).join(', ') || item.sender}}</p>
              <p>Para: {{cache[item.id]!.to?.map(a=>a.address).join(', ') || 'Não informado'}}</p>
              <p v-if="cache[item.id]!.cc?.length">Cc: {{cache[item.id]!.cc?.map(a=>a.address).join(', ')}}</p>
            </details>
            <MailMessageActions reader :ids="[item.id]" :folders="folders" :source-folder="sourceFolder" :disabled="busy" @changed="(warning,action)=>emit('changed',warning,action)">
              <MailReplyShortcuts @compose="emit('compose',$event,cache[item.id]!)" />
            </MailMessageActions>
          </div>
        <MailInviteCard v-if="cache[item.id]!.calendarInvite&&expanded.includes(item.id)" :message-id="item.id" />
        <div class="flex flex-wrap gap-2 py-3"><UButton type="button" color="neutral" variant="outline" v-if="cache[item.id]!.html" @click="plain=plain.includes(item.id)?plain.filter(id=>id!==item.id):[...plain,item.id]">{{plain.includes(item.id)?'Ver mensagem formatada':'Ver texto simples'}}</UButton><UButton type="button" color="neutral" variant="outline" v-if="cache[item.id]!.blockedImages&&!cache[item.id]!.remoteAllowed" @click="allowImages(item.id)">Carregar imagens externas</UButton></div>
        <p v-if="cache[item.id]!.bodyWarning" role="alert">{{cache[item.id]!.bodyWarning}}</p><MailBody :html="cache[item.id]!.html" :text="cache[item.id]!.text" :plain="plain.includes(item.id)" :remote-allowed="cache[item.id]!.remoteAllowed" />
        <div v-if="cache[item.id]!.attachments?.length" class="thread-files grid gap-2.5 border-t border-(--line) pt-4 text-xs [overflow-wrap:anywhere] [&_a]:text-(--blue)"><strong>Anexos</strong><template v-for="file in cache[item.id]!.attachments" :key="file.part"><UButton v-if="file.size<=25000000" type="button" color="neutral" variant="ghost" :disabled="downloading" @click="downloadAttachment(attachmentUrl(item.id,file.part),file.name)">Baixar {{file.name}}</UButton><span v-else>{{file.name}} · acima do limite de 25 MB</span></template></div></template>
      </section></div></div>
    </article>
    <p v-if="busy" role="status">Consultando conversa...</p><UButton type="button" color="neutral" variant="outline" v-if="more" :disabled="busy" @click="emit('more')">Carregar mais mensagens</UButton>
  </section>
</template>
