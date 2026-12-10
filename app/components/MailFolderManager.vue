<script setup lang="ts">

const confirmOpen=ref(false),confirmText=ref('')
let confirmResolver:((value:boolean)=>void)|undefined
function confirmDialog(text:string){confirmText.value=text;confirmOpen.value=true;nextTick(()=>document.getElementById('folder-confirm-cancel')?.focus());return new Promise<boolean>(resolve=>confirmResolver=resolve)}
function answerConfirm(value:boolean){confirmResolver?.(value);confirmResolver=undefined;confirmOpen.value=false}
watch(confirmOpen,open=>{if(!open&&confirmResolver)answerConfirm(false)})
onBeforeUnmount(()=>answerConfirm(false))

type Folder={id:string;name:string;ancestors:string[];originalParent?:string}

const props=defineProps<{folders:Folder[]}>(),emit=defineEmits<{updated:[]}>()

const folderQuery=ref('')
const selectedFolder=computed(()=>props.folders.find(f=>f.id===selected.value))
const folderList=computed(()=>props.folders.filter(f=>path(f).toLocaleLowerCase('pt-BR').includes(folderQuery.value.toLocaleLowerCase('pt-BR'))).sort((a,b)=>path(a).localeCompare(path(b),'pt-BR')))
function choose(folder:Folder){if(busy.value||uncertain.value)return;parent.value=folder.originalParent && (['1','2'].includes(folder.originalParent)||props.folders.some(f=>f.id===folder.originalParent&&!trashed(f)))?folder.originalParent:'1';selected.value=folder.id;action.value=trashed(folder)?'restore':'rename';selectFolder()}
const action=ref('create'),selected=ref(''),parent=ref('1'),name=ref(''),busy=ref(false),error=ref(''),notice=ref(''),uncertain=ref(false)

const trashed=(folder:Folder)=>folder.ancestors.includes('3')

const destructive=computed(()=>['trash','restore','delete'].includes(action.value))

const editable=computed(()=>props.folders.filter(folder=>Number(folder.id)>=256 && (['restore','delete'].includes(action.value)?trashed(folder):!trashed(folder))))

const path=(folder:Folder)=>[...folder.ancestors.map(id=>props.folders.find(f=>f.id===id)?.name).filter(Boolean),folder.name].join(' / ')

function selectFolder(){name.value=props.folders.find(folder=>folder.id===selected.value)?.name||'';error.value='';notice.value=''}

function reset(){name.value='';selected.value='';error.value='';notice.value=''}

async function requestFolderAction(next:'trash'|'delete'){
  if(busy.value||uncertain.value||confirmOpen.value)return
  const previous=action.value
  action.value=next
  await save()
  action.value=selected.value?previous:'create'
}

async function save(){

  if(busy.value||uncertain.value||confirmOpen.value)return

  error.value='';notice.value=''

  const original=props.folders.find(folder=>folder.id===selected.value)

  const location=parent.value==='1'?'suas pastas':props.folders.find(folder=>folder.id===parent.value)?.name

  if(!await confirmDialog(destructive.value ? (action.value==='delete'?`Excluir definitivamente a pasta "${original?.name}", suas subpastas e todas as mensagens? Esta ação não pode ser desfeita.`:action.value==='restore'?`Restaurar "${original?.name}" em ${location}?`:`Mover "${original?.name}", suas subpastas e mensagens para a Lixeira?`) : action.value==='create'?`Criar a pasta "${name.value.trim()}" em ${location}?`:`Renomear "${original?.name}" para "${name.value.trim()}"? As mensagens serão mantidas.`))return

  busy.value=true

  try{await $fetch('/api/mail/folders',{method:'POST',retry:0,timeout:25000,body:{action:action.value,name:name.value,parent:parent.value,id:selected.value,previousName:original?.name,confirmed:true,requestId:crypto.randomUUID()}});notice.value=action.value==='create'?'Pasta criada.':action.value==='rename'?'Pasta renomeada.':action.value==='trash'?'Pasta movida para a Lixeira.':action.value==='restore'?'Pasta restaurada.':'Pasta excluída definitivamente.';emit('updated');name.value='';selected.value=''}

  catch(e:any){error.value=e?.data?.statusMessage||'Não foi possível confirmar. Atualize a lista antes de repetir.';const status=e?.statusCode||e?.response?.status;uncertain.value=!status||status>=500}

  finally{busy.value=false}

}

</script>

<template>

  <section class="folder-workspace text-(--ink) grid min-h-[420px] grid-cols-1 min-[641px]:grid-cols-[280px_minmax(0,1fr)] bg-[linear-gradient(125deg,color-mix(in_srgb,var(--surface)_82%,transparent),color-mix(in_srgb,var(--surface)_94%,transparent))]" aria-label="Gerenciar pastas">
    <aside class="folder-list-pane min-w-0 border-b border-(--line) bg-[color-mix(in_srgb,var(--bg)_62%,transparent)] min-[641px]:border-r min-[641px]:border-b-0"><div class="folder-list-toolbar sticky top-0 z-10 flex gap-2 border-b border-(--line) bg-[color-mix(in_srgb,var(--surface)_55%,transparent)] p-3 backdrop-blur-lg min-[641px]:p-4"><UInput v-model="folderQuery" icon="i-lucide-search" placeholder="Buscar pasta" aria-label="Buscar no gerenciador" class="w-full" /><UButton icon="i-lucide-folder-plus" aria-label="Criar pasta" title="Criar pasta" color="primary" variant="soft" :disabled="busy||uncertain" @click="action='create';reset()" /></div><div class="folder-manager-list hub-scrollbar max-h-[180px] overflow-auto p-2 min-[641px]:max-h-[52dvh]" aria-label="Pastas"><UButton color="neutral" variant="ghost" class="mb-0.5 min-h-[58px]! w-full! justify-start! gap-2.5! whitespace-normal! rounded-[10px]! border! border-transparent! bg-transparent! p-2.5! text-left! text-(--ink)! transition-colors motion-reduce:transition-none hover:bg-(--soft)! aria-pressed:border-[color-mix(in_srgb,var(--blue)_20%,transparent)]! aria-pressed:bg-[color-mix(in_srgb,var(--blue)_14%,transparent)]! aria-pressed:text-(--blue)! [&>.iconify]:size-[18px] [&>.iconify]:shrink-0 [&>span:not(.deleted-label)]:min-w-0 [&>span:not(.deleted-label)]:text-[13px] [&>span:not(.deleted-label)]:[overflow-wrap:anywhere] [&_small]:mt-[3px] [&_small]:block [&_small]:text-[10px] [&_small]:text-(--muted)" :aria-pressed="selected===folder.id" v-for="folder in folderList" :key="folder.id" type="button" :disabled="busy||uncertain" :class="{'is-selected':selected===folder.id}" @click="choose(folder)"><UIcon :name="trashed(folder)?'i-lucide-trash-2':'i-lucide-folder'" /><span>{{folder.name}}<small>{{folder.ancestors.length?path(folder).split(' / ').slice(0,-1).join(' / '):'Pasta principal'}}</small></span><span v-if="trashed(folder)" class="deleted-label ml-auto shrink-0 text-[10px] text-(--muted)">Excluída</span></UButton><p v-if="!folderList.length" class="p-4 text-xs text-(--muted)">Nenhuma pasta encontrada.</p></div></aside>
    <div class="folder-detail-pane flex min-w-0 flex-col gap-[22px] p-5 min-[641px]:px-7 min-[641px]:py-6"><div v-if="selectedFolder && Number(selectedFolder.id)<256" class="folder-protected m-auto max-w-[280px] py-[30px] text-center text-[13px] leading-relaxed text-(--muted) [&>h3]:text-(--ink) [&>.iconify]:size-7"><UIcon name="i-lucide-lock-keyhole" /><h3>{{selectedFolder.name}}</h3><p>Esta é uma pasta padrão do correio e está protegida contra alterações.</p></div><template v-else><div v-if="action!=='create' && !confirmOpen" class="folder-detail-toolbar flex flex-wrap gap-[9px] border-b border-(--line) pb-5 [&_button]:text-xs [&_button]:shadow-none"><UButton icon="i-lucide-folder-plus" label="Criar pasta" title="Criar pasta" aria-label="Criar pasta" color="neutral" :variant="action==='create'?'soft':'ghost'" :disabled="busy||uncertain" @click="action='create';reset()" /><template v-if="selectedFolder"><UButton v-if="!trashed(selectedFolder)" icon="i-lucide-pencil" label="Renomear" title="Renomear" aria-label="Renomear" color="neutral" :variant="action==='rename'?'soft':'ghost'" :disabled="busy||uncertain" @click="action='rename'" /><UButton v-if="!trashed(selectedFolder)" icon="i-lucide-trash-2" label="Mover para a Lixeira" title="Mover para a Lixeira" aria-label="Mover para a Lixeira" color="error" :variant="action==='trash'?'soft':'ghost'" :disabled="busy||uncertain" @click="requestFolderAction('trash')" /><UButton v-if="trashed(selectedFolder)" icon="i-lucide-archive-restore" label="Restaurar" title="Restaurar" aria-label="Restaurar" color="neutral" :variant="action==='restore'?'soft':'ghost'" :disabled="busy||uncertain" @click="action='restore'" /><UButton v-if="trashed(selectedFolder)" icon="i-lucide-trash" label="Excluir definitivamente" title="Excluir definitivamente" aria-label="Excluir definitivamente" color="error" :variant="action==='delete'?'soft':'ghost'" :disabled="busy||uncertain" @click="requestFolderAction('delete')" /></template></div>
    <p class="m-0! text-xs! font-medium! text-(--ink)" role="status">{{action==='create'?'Criar pasta':action==='rename'?'Renomear pasta':action==='trash'?'Mover para a Lixeira':action==='restore'?'Restaurar pasta':'Excluir definitivamente'}}</p><section v-if="confirmOpen" class="folder-inline-confirm grid max-w-[540px] gap-3.5 rounded-2xl border border-(--line) bg-(--soft) p-6 [&>.iconify]:size-7 [&>.iconify]:text-(--blue) [&>h3]:m-0 [&>h3]:text-base [&>p]:m-0 [&>p]:text-[13px] [&>p]:leading-relaxed [&>p]:text-(--muted) [&>p]:[overflow-wrap:anywhere] [&>div]:mt-2 [&>div]:flex [&>div]:flex-wrap [&>div]:justify-end [&>div]:gap-2.5" role="alertdialog" aria-modal="false" aria-labelledby="folder-confirm-title"><UIcon name="i-lucide-circle-help" /><h3 id="folder-confirm-title">Confirmar operação</h3><p>{{confirmText}}</p><div><UButton id="folder-confirm-cancel" type="button" color="neutral" variant="outline" @click="answerConfirm(false)">Cancelar</UButton><UButton type="button" :color="action==='delete'?'error':'primary'" @click="answerConfirm(true)">{{action==='restore'?'Restaurar':action==='delete'?'Excluir definitivamente':action==='trash'?'Mover para Lixeira':'Confirmar'}}</UButton></div></section><form v-show="!confirmOpen" class="flex w-full min-w-0 max-w-[540px] flex-col items-stretch gap-[18px]" @submit.prevent="save">

      <UFormField :label="action==='create'?'Criar dentro de':'Pasta'" :ui="{root:'grid! min-w-0! gap-1.5!',label:'block! m-0! text-xs! font-medium!'}">

        <USelect v-if="action==='create'" v-model="parent" aria-label="Criar dentro de" class="w-full! min-w-0! justify-between! text-sm!" :disabled="busy||uncertain" :items="[{label:'Minhas pastas',value:'1'},{label:'Caixa de entrada',value:'2'},...editable.map(folder=>({label:path(folder),value:folder.id}))]" />

        <p v-else class="m-0 text-sm font-medium">{{selectedFolder?.name || 'Selecione uma pasta na lista'}}</p>

      </UFormField>

      <UFormField v-if="action==='restore'" label="Restaurar em" :ui="{root:'grid! min-w-0! gap-1.5!',label:'block! m-0! text-xs! font-medium!'}"><USelect v-model="parent" aria-label="Pasta de destino da restauração" class="w-full!" :disabled="busy||uncertain" :items="[{label:'Minhas pastas (principal)',value:'1'},{label:'Caixa de entrada',value:'2'},...props.folders.filter(folder=>Number(folder.id)>=256&&!trashed(folder)&&folder.id!==selected&&!folder.ancestors.includes(selected)).map(folder=>({label:path(folder),value:folder.id}))]" /><p class="m-0 text-xs text-(--muted)">Escolha onde a pasta e seu conteúdo serão restaurados.</p></UFormField>
      <UFormField v-if="!destructive" :label="action==='create'?'Nome':'Novo nome'" :ui="{root:'grid! min-w-0! gap-1.5!',label:'block! m-0! text-xs! font-medium!'}">

        <UInput v-model="name" :aria-label="action==='create'?'Nome':'Novo nome'" class="w-full! min-w-0!" :ui="{base:'w-full! text-sm!'}" :maxlength="100" :disabled="busy||uncertain" placeholder="Ex.: Projetos" />

      </UFormField>

      <UButton :color="action==='delete'?'error':'primary'" type="submit" class="w-auto! max-w-full! self-start! justify-self-start! justify-center! px-5! text-xs!" :icon="action==='create'?'i-lucide-folder-plus':'i-lucide-check'" :loading="busy" :disabled="busy||uncertain||(!destructive&&!name.trim())||(action!=='create'&&!selected)">{{busy?'Salvando...':action==='create'?'Criar pasta':action==='rename'?'Salvar nome':action==='trash'?'Mover para Lixeira':action==='restore'?'Restaurar pasta':'Excluir definitivamente'}}</UButton>

    </form>

    <p v-if="error" role="alert" class="m-0 text-xs leading-relaxed text-error">{{error}}</p>

    <p v-if="notice" role="status" class="m-0 text-xs leading-relaxed text-(--muted)">{{notice}}</p>

    <UButton v-if="uncertain" type="button" color="neutral" variant="outline" class="w-full whitespace-normal text-xs" :disabled="busy" @click="emit('updated');notice='Confira a lista atualizada antes de tentar outra operação.'">Atualizar lista</UButton>

    <p class="m-0! text-xs! leading-relaxed text-(--muted)">Pastas padrão são protegidas. Excluir definitivamente remove mensagens e subpastas.</p>

    </template></div>
  </section>


</template>
