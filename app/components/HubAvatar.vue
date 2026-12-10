<script setup lang="ts">
import {chatUuid} from '~~/shared/chat'
const props=defineProps<{name:string;directoryId?:string}>()
const emit=defineEmits<{available:[value:boolean]}>()
const failed=ref(false)
const loaded=ref(false)
const src=computed(()=>chatUuid(props.directoryId)?'/api/directory/avatar/'+props.directoryId:'')
const initials=computed(()=>props.name.trim().split(/[\s.@_-]+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase())
watch(src,()=>{failed.value=false;loaded.value=false;emit('available',false)})
watch(loaded,value=>emit('available',value))
</script>
<template><span class="hub-avatar relative grid size-full min-h-9 min-w-9 place-items-center overflow-hidden rounded-[inherit]" aria-hidden="true"><span v-if="!loaded" class="grid size-full place-items-center">{{initials}}</span><img v-if="src&&!failed" class="absolute inset-0 block size-full object-cover transition-opacity duration-200 motion-reduce:transition-none" :class="loaded?'opacity-100':'opacity-0'" :src="src" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" @load="loaded=true" @error="failed=true;loaded=false"></span></template>
