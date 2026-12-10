<script setup lang="ts">
const {pending,answer}=useNuxtApp().$hubDialog
const host=ref<HTMLElement|null>(null)
let previous:{node:HTMLElement;inert:boolean}[]=[]
let revision=0
function restore(){for(const item of previous)if(item.node.isConnected)item.node.inert=item.inert;previous=[]}
function finish(value:boolean){restore();answer(value)}
watch(pending,async value=>{
  const current=++revision
  restore()
  if(!value)return
  await nextTick()
  if(current!==revision||!pending.value)return
  for(const child of document.body.children){if(child instanceof HTMLElement&&child!==host.value){previous.push({node:child,inert:child.inert});child.inert=true}}
},{flush:'post',immediate:true})
onBeforeUnmount(()=>{revision++;restore();answer(false)})
</script>
<template><Teleport to="body"><div ref="host"><MailActionConfirm v-if="pending" :title="pending.title" :description="pending.description" :confirm-label="pending.confirmLabel" :cancel-label="pending.cancelLabel" eyebrow="HUB NTL · CONFIRMAÇÃO" :trash="false" @answer="finish" /></div></Teleport></template>
