<script setup lang="ts">
import {spamSenderTarget,spamSenderNotice} from '~~/shared/mail-spam-senders'
const {confirm:confirmDialog,active:dialogActive}=useHubDialog()
const props=defineProps<{ids:string[];folders:{id:string;name:string}[];sourceFolder?:string;disabled?:boolean;reader?:boolean}>()
const emit=defineEmits<{changed:[warning?:string,action?:string]}>()
const action=ref('read'),destination=ref(''),busy=ref(false),error=ref(''),notice=ref(''),uncertain=ref(false)
const expanded=ref(false),moreOpen=ref(false)
const extraActions=computed(()=>[
  {label:'Marcar como lida',icon:'i-lucide-mail-open',disabled:blocked.value,onSelect:()=>choose('read')},
  {label:'Marcar como n\u00e3o lida',icon:'i-lucide-mail',disabled:blocked.value,onSelect:()=>choose('unread')},
  {label:'Remover favorito',icon:'i-lucide-star-off',disabled:blocked.value,onSelect:()=>choose('unflag')},
  {label:'Arquivar',icon:'i-lucide-archive',disabled:blocked.value,onSelect:()=>choose('archive')},
  {label:'Marcar como spam',icon:'i-lucide-shield-alert',disabled:blocked.value,onSelect:()=>choose('spam')},
  {label:'N\u00e3o \u00e9 spam',icon:'i-lucide-shield-check',disabled:blocked.value,onSelect:()=>choose('notSpam')},
])
const readerActions=computed(()=>[
  {label:'Mover para pasta',icon:'i-lucide-folder-input',disabled:blocked.value,onSelect:()=>choose('move')},
  {label:'Favoritar',icon:'i-lucide-star',disabled:blocked.value,onSelect:()=>choose('flag')},
  ...extraActions.value,
  {label:'Mover para lixeira',icon:'i-lucide-trash-2',disabled:blocked.value,onSelect:()=>choose('trash')},
])
const folderOptions=computed(()=>props.folders.map(folder=>({label:folder.name,value:folder.id})))
const labels:Record<string,string>={read:'Marcar como lida',unread:'Marcar como não lida',flag:'Favoritar',unflag:'Remover favorito',move:'Mover para pasta',archive:'Arquivar',trash:'Mover para lixeira',spam:'Marcar como spam',notSpam:'Não é spam'}
const archive=computed(()=>props.folders.find(f=>/^(archive|archives|arquivo|arquivados)$/i.test(f.name)))
const blocked=computed(()=>busy.value||props.disabled||!props.ids.length||uncertain.value)
function choose(value:string){if(blocked.value)return;action.value=value;moreOpen.value=false;expanded.value=value==='move';if(value!=='move')void execute()}
watch(()=>props.ids.join(','),()=>{notice.value='';error.value='';uncertain.value=false})
async function execute(){
  if(busy.value||!props.ids.length||props.disabled||uncertain.value)return
  const folder=action.value==='archive'?archive.value?.id:destination.value
  if((action.value==='move'||action.value==='archive')&&!folder){error.value=action.value==='archive'?'Não há uma pasta de arquivo disponível. Use Mover para pasta.':'Escolha a pasta de destino.';return}
  const target=(action.value==='move'||action.value==='archive')?` para ${props.folders.find(f=>f.id===folder)?.name}`:''
  const senderTarget=spamSenderTarget(action.value==='archive'?'move':action.value,props.sourceFolder,folder)
  if(!await confirmDialog(`${labels[action.value]}${target}: ${props.ids.length} mensagem(ns)? A alteração será feita na sua conta do serviço de e-mail.${spamSenderNotice(senderTarget)}${action.value==='trash'?' Nenhuma exclusão permanente será feita.':''}`))return
  busy.value=true;error.value='';notice.value=''
  try{const result=await $fetch<{senderWarning?:string}>('/api/mail/actions',{method:'POST',retry:0,timeout:35000,body:{ids:[...props.ids],action:action.value==='archive'?'move':action.value,folder,senderTarget,confirmed:true,requestId:crypto.randomUUID()}});notice.value=result.senderWarning||'Alteração confirmada.';emit('changed',result.senderWarning,action.value)}
  catch(e:any){error.value=e?.data?.statusMessage||'Resultado não confirmado. Atualize a caixa antes de repetir.';uncertain.value=true}
  finally{busy.value=false}
}
</script>
<template>
  <section :class="reader?'min-w-0':'mt-1 mb-3.5 min-w-0 py-2'" aria-label="Organizar mensagens" :aria-busy="busy">
    <div class="flex flex-wrap items-center gap-2 [&_button]:min-h-11 [&_button]:min-w-11">
      <slot v-if="reader" />
      <template v-else><UButton type="button" variant="soft" icon="i-lucide-folder-input" :disabled="blocked" :aria-expanded="expanded" @click="expanded?expanded=false:choose('move')">Mover</UButton>
      <UTooltip text="Favoritar"><UButton type="button" variant="ghost" color="neutral" icon="i-lucide-star" :disabled="blocked" aria-label="Sinalizar mensagem" @click="choose('flag')" /></UTooltip>
      <UTooltip text="Mover para lixeira"><UButton type="button" variant="ghost" color="neutral" icon="i-lucide-trash-2" :disabled="blocked" aria-label="Excluir mensagem" @click="choose('trash')" /></UTooltip>
      </template>
      <UDropdownMenu v-model:open="moreOpen" :items="reader?readerActions:extraActions" :content="{align:'end'}"><UButton type="button" :class="reader?'justify-center':'ml-auto'" variant="ghost" color="neutral" icon="i-lucide-ellipsis" :disabled="blocked" aria-label="Mais ações" title="Mais ações"><span v-if="!reader">Mais</span></UButton></UDropdownMenu>
    </div>
    <Transition enter-active-class="transition duration-150 motion-reduce:transition-none" leave-active-class="transition duration-150 motion-reduce:transition-none" enter-from-class="-translate-y-1 opacity-0" leave-to-class="-translate-y-1 opacity-0"><div v-if="expanded" class="mt-2.5 flex flex-wrap items-end gap-2 rounded-xl border border-default bg-default p-3.5 [&_button]:min-h-11">
      <label class="grid min-w-0 flex-[1_1_200px] gap-1.5 text-xs text-muted">Destino<USelect v-model="destination" :items="folderOptions" placeholder="Escolher pasta de destino" aria-label="Pasta de destino" :disabled="blocked" class="min-h-11 w-full" /></label>
      <UButton type="button" icon="i-lucide-folder-input" :loading="busy" :disabled="blocked||!destination" @click="execute">Mover</UButton>
      <UButton type="button" color="neutral" variant="ghost" :disabled="busy" @click="expanded=false">Cancelar</UButton>
    </div></Transition>
    <span v-if="ids.length>1" class="mt-2 block text-xs text-muted">{{ids.length}} mensagens selecionadas</span>
    <p v-if="error" class="text-xs leading-relaxed text-error" role="alert">{{error}}</p><p v-if="notice" class="text-xs leading-relaxed text-muted" role="status">{{notice}}</p>
  </section>
</template>
