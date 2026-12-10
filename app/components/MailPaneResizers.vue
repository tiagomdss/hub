<script setup lang="ts">
import {fitMailPanes,mailPaneLimits,readMailPaneWidths,type MailPane,type MailPaneWidths} from '~~/shared/mail-pane-layout'
const props=defineProps<{account:string}>()
const anchor=ref<HTMLElement|null>(null),widths=ref<MailPaneWidths>({folders:254,messages:370}),available=ref(1000),dragging=ref<MailPane|null>(null)
let workspace:HTMLElement|null=null,observer:ResizeObserver|undefined,stopAccountWatch:(()=>void)|undefined
let drag:{pointer:number;startX:number;initial:MailPaneWidths;target:HTMLElement;pane:MailPane}|undefined
let preferred:MailPaneWidths={folders:254,messages:370}
const labels={folders:'Ajustar largura das pastas',messages:'Ajustar largura da lista de e-mails'}
const controls={folders:'mail-folder-navigation',messages:'mail-message-list'}
const cacheKey=()=> 'ntl-mail-pane-widths:'+props.account.toLowerCase()
function defaults():MailPaneWidths{
  if(!workspace)return {folders:254,messages:370}
  const style=getComputedStyle(workspace)
  return {folders:parseFloat(style.getPropertyValue('--mail-default-folders'))||254,messages:parseFloat(style.getPropertyValue('--mail-default-messages'))||370}
}
function apply(value:MailPaneWidths){
  if(!workspace)return
  available.value=workspace.clientWidth
  widths.value=fitMailPanes(available.value,value)
  workspace.style.setProperty('--mail-folders-width',widths.value.folders+'px')
  workspace.style.setProperty('--mail-messages-width',widths.value.messages+'px')
}
function persist(){preferred={...widths.value};if(props.account)try{localStorage.setItem(cacheKey(),JSON.stringify(preferred))}catch{}}
function finish(cancel=false){
  const current=drag;if(!current)return
  drag=undefined;dragging.value=null;workspace?.classList.remove('mail-is-resizing')
  if(cancel)apply(current.initial);else persist()
  if(current.target.hasPointerCapture(current.pointer))current.target.releasePointerCapture(current.pointer)
}
function start(event:PointerEvent,pane:MailPane){
  if(event.button!==0||!workspace||!matchMedia('(min-width:761px)').matches)return
  event.preventDefault();finish(true)
  const target=event.currentTarget as HTMLElement
  target.focus();target.setPointerCapture(event.pointerId)
  drag={pointer:event.pointerId,startX:event.clientX,initial:{...widths.value},target,pane}
  dragging.value=pane;workspace.classList.add('mail-is-resizing')
}
function move(event:PointerEvent){
  if(!drag||event.pointerId!==drag.pointer)return
  apply({...drag.initial,[drag.pane]:drag.initial[drag.pane]+event.clientX-drag.startX})
}
function reset(pane:MailPane){apply({...widths.value,[pane]:defaults()[pane]});persist()}
function keys(event:KeyboardEvent,pane:MailPane){
  if(event.key==='Escape'&&drag){event.preventDefault();finish(true);return}
  if(!['ArrowLeft','ArrowRight','Home','End','Enter'].includes(event.key))return
  event.preventDefault()
  if(event.key==='Enter'){reset(pane);return}
  const limits=mailPaneLimits(available.value,widths.value.folders,pane)
  const next=event.key==='Home'?limits.min:event.key==='End'?limits.max:widths.value[pane]+(event.key==='ArrowLeft'?-1:1)*(event.shiftKey?50:10)
  apply({...widths.value,[pane]:next});persist()
}
onMounted(()=>{
  workspace=anchor.value?.closest('.mail') as HTMLElement|null
  if(!workspace)return
  stopAccountWatch=watch(()=>props.account,()=>{
    finish(true)
    let saved:MailPaneWidths|null=null
    if(props.account)try{saved=readMailPaneWidths(localStorage.getItem(cacheKey()))}catch{}
    preferred=saved||defaults()
    if(matchMedia('(min-width:761px)').matches)apply(preferred)
  },{immediate:true})
  observer=new ResizeObserver(()=>{
    if(matchMedia('(min-width:761px)').matches&&workspace&&workspace.clientWidth>0)apply(preferred)
    else finish(true)
  });observer.observe(workspace)
})
onBeforeUnmount(()=>{finish(true);observer?.disconnect();stopAccountWatch?.()})
</script>
<template>
  <div ref="anchor" class="mail-pane-resizers contents">
    <div v-for="pane in (['folders','messages'] as const)" :key="pane"
      class="mail-pane-resizer group absolute inset-y-0 z-10 hidden w-3 touch-none cursor-col-resize items-center justify-center outline-offset-[-3px] min-[761px]:flex before:absolute before:inset-y-0 before:inset-x-1 before:bg-(--blue) before:opacity-0 before:transition-opacity before:duration-[120ms] hover:before:opacity-30 focus-visible:before:opacity-30 motion-reduce:before:transition-none"
      :class="[pane==='folders'?'left-[calc(var(--mail-folders-width,var(--mail-default-folders))-6px)]':'left-[calc(var(--mail-folders-width,var(--mail-default-folders))+var(--mail-messages-width,var(--mail-default-messages))-6px)]',{'is-dragging before:opacity-30':dragging===pane}]"
      role="separator" tabindex="0" aria-orientation="vertical" :aria-label="labels[pane]" :aria-controls="controls[pane]"
      :aria-valuenow="widths[pane]" :aria-valuemin="mailPaneLimits(available,widths.folders,pane).min" :aria-valuemax="mailPaneLimits(available,widths.folders,pane).max" :aria-valuetext="widths[pane]+' pixels'"
      title="Arraste para ajustar · Duplo clique ou Enter para restaurar" @pointerdown="start($event,pane)" @pointermove="move" @pointerup="finish()" @pointercancel="finish(true)" @lostpointercapture="finish()" @dblclick="reset(pane)" @keydown="keys($event,pane)">
      <span aria-hidden="true" class="relative h-8 w-1 rounded bg-(--muted) opacity-35 group-hover:bg-(--blue) group-hover:opacity-100 group-focus-visible:bg-(--blue) group-focus-visible:opacity-100 group-[.is-dragging]:bg-(--blue) group-[.is-dragging]:opacity-100"></span>
    </div>
  </div>
</template>
