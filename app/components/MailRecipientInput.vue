<script setup lang="ts">
type Contact={name:string;email:string}
const props=defineProps<{modelValue:string;label:string;disabled:boolean;placeholder:string}>()
const emit=defineEmits<{'update:modelValue':[value:string];edited:[]}>()
const listId=useId(),input=ref<{inputRef?:HTMLInputElement}|null>(null),focused=ref(false),contacts=ref<Contact[]>([]),active=ref(-1),loading=ref(false),hint=ref('')
let timer:ReturnType<typeof setTimeout>|undefined,blurTimer:ReturnType<typeof setTimeout>|undefined,controller:AbortController|undefined,sequence=0
function clear(){++sequence;clearTimeout(timer);controller?.abort();contacts.value=[];active.value=-1;loading.value=false}
function search(){
  clear();hint.value=''
  const query=props.modelValue.split(/[;,]/).at(-1)?.trim()||''
  if(!focused.value||props.disabled||query.length<2||query.length>100)return
  const current=sequence
  timer=setTimeout(async()=>{
    controller=new AbortController();loading.value=true
    try{const result=await $fetch<{contacts:Contact[]}>('/api/mail/contacts',{query:{q:query},signal:controller.signal,retry:0});if(current===sequence){const existing=props.modelValue.split(/[;,]/).slice(0,-1).map(value=>value.trim().toLowerCase());contacts.value=result.contacts.filter(contact=>!existing.includes(contact.email.toLowerCase()));hint.value=contacts.value.length?'':'Sem sugestões. Você pode digitar o e-mail completo.'}}
    catch(e:any){if(current===sequence&&e?.name!=='AbortError')hint.value='Sugestões indisponíveis. Você pode digitar o e-mail completo.'}
    finally{if(current===sequence)loading.value=false}
  },300)
}
watch(()=>props.modelValue,search)
watch(()=>props.disabled,value=>{if(value)clear()})
function choose(contact:Contact){
  if(props.disabled)return
  clearTimeout(blurTimer)
  const boundary=Math.max(props.modelValue.lastIndexOf(','),props.modelValue.lastIndexOf(';'))
  const prefix=boundary>=0?props.modelValue.slice(0,boundary+1).trimEnd()+' ':''
  emit('update:modelValue',`${prefix}${contact.email}, `);emit('edited');clear();hint.value='';input.value?.inputRef?.focus()
}
function keydown(event:KeyboardEvent){
  if(props.disabled)return
  if(event.key==='Escape'){event.preventDefault();clear();hint.value='';return}
  if(!contacts.value.length)return
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();active.value=active.value<0?(event.key==='ArrowDown'?0:contacts.value.length-1):(active.value+(event.key==='ArrowDown'?1:-1)+contacts.value.length)%contacts.value.length}
  if(event.key==='Enter'){event.preventDefault();choose(contacts.value[Math.max(0,active.value)]!)}
}
function focus(){clearTimeout(blurTimer);focused.value=true;search()}
function blur(){blurTimer=setTimeout(()=>{focused.value=false;clear();hint.value=''},150)}
onBeforeUnmount(()=>{clear();clearTimeout(blurTimer)})
</script>
<template>
  <div class="relative min-w-0 flex-1">
    <UInput ref="input" class="w-full min-w-0" variant="none"
      :ui="{base:'w-full min-w-0 rounded-none border-0 bg-transparent px-0 py-3 text-[13px] text-(--ink) focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--blue)'}"
      :model-value="modelValue" :disabled="disabled" :aria-label="label" :placeholder="placeholder"
      maxlength="12000" autocomplete="off" :spellcheck="false" role="combobox" aria-autocomplete="list"
      :aria-expanded="focused&&contacts.length>0" :aria-controls="listId"
      :aria-activedescendant="active>=0?listId+'-'+active:undefined"
      @update:model-value="emit('update:modelValue',String($event??''));emit('edited')"
      @focus="focus" @blur="blur" @keydown="keydown" />
    <Transition enter-active-class="transition duration-150 motion-reduce:transition-none"
      leave-active-class="transition duration-150 motion-reduce:transition-none"
      enter-from-class="-translate-y-1 opacity-0" leave-to-class="-translate-y-1 opacity-0">
      <div v-if="focused&&(contacts.length||loading||hint)"
        class="absolute inset-x-0 top-full z-20 max-h-[260px] overflow-auto rounded-lg border border-(--line) bg-(--surface) shadow-xl">
        <p v-if="loading" class="m-0 px-3 py-2.5 text-xs text-(--muted)" role="status">Buscando contatos...</p>
        <div :id="listId" role="listbox" :aria-label="'Sugestões para '+label">
          <UButton v-for="(contact,index) in contacts" :id="listId+'-'+index" :key="contact.email"
            type="button" color="neutral" variant="ghost" role="option" :aria-selected="active===index"
            :disabled="disabled" tabindex="-1"
            class="min-h-11 w-full justify-start gap-2.5 rounded-none p-3 text-left text-(--ink) hover:bg-(--soft)"
            :class="{'bg-(--soft)':active===index}" @mousedown.prevent @click="choose(contact)">
            <span aria-hidden="true" class="grid size-[30px] shrink-0 place-items-center rounded-full bg-(--soft) text-[10px] text-(--blue)">{{contact.name.slice(0,2).toUpperCase()}}</span>
            <span class="grid min-w-0 gap-1">
              <strong class="truncate text-xs">{{contact.name}}</strong>
              <small class="truncate text-[11px] text-(--muted)">{{contact.email}}</small>
            </span>
          </UButton>
        </div>
        <p v-if="hint" class="m-0 px-3 py-2.5 text-xs text-(--muted)" role="status">{{hint}}</p>
      </div>
    </Transition>
  </div>
</template>
