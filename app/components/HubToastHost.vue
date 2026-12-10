<script setup lang="ts">
// Preserve the notification API while Nuxt UI owns rendering and timing.
const {items,dismiss}=useHubToast()
const toast=useToast()
const visible=new Set<string>()
watch(items,current=>{
  const ids=new Set(current.map(item=>item.id))
  for(const id of visible)if(!ids.has(id)){toast.remove(id);visible.delete(id)}
  for(const item of current){
    if(visible.has(item.id))continue
    visible.add(item.id)
    toast.add({
      id:item.id,
      description:item.message,
      color:item.kind==='error'?'error':item.kind==='success'?'success':'primary',
      icon:item.kind==='error'?'i-lucide-circle-alert':item.kind==='success'?'i-lucide-circle-check':'i-lucide-info',
      duration:item.duration,
      close:true,
      'onUpdate:open':open=>{if(!open)dismiss(item.id)},
    })
  }
},{immediate:true})
onBeforeUnmount(()=>{for(const id of visible)toast.remove(id)})
</script>
<template><span hidden aria-hidden="true" /></template>
