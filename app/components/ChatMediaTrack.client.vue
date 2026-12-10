<script setup lang="ts">
import type {Track} from 'livekit-client'
const props=defineProps<{track:Track;local?:boolean;screen?:boolean}>()
const media=ref<HTMLMediaElement>()
let attached:Track|undefined
function detach(){if(attached&&media.value)attached.detach(media.value);attached=undefined}
watch(()=>props.track,async track=>{detach();await nextTick();if(media.value){track.attach(media.value);attached=track}},{flush:'post'})
onMounted(()=>{if(media.value){props.track.attach(media.value);attached=props.track}})
onBeforeUnmount(detach)
</script>
<template><audio v-if="track.kind==='audio'" ref="media" autoplay /><video v-else ref="media" autoplay playsinline :muted="local" class="block size-full rounded-[inherit] bg-[#10151e]" :class="[screen?'screen-track object-contain':'object-cover',{'local-camera -scale-x-100':local&&!screen}]" /></template>
