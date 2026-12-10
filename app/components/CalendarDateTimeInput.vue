<script setup lang="ts">
const props=defineProps<{modelValue:string;dateOnly:boolean;disabled:boolean;label:string}>()
const selectOpen=ref(false)
// Keep the editor focus trap out of the select's keyboard navigation.
function stopSelectKeys(event:KeyboardEvent){if(selectOpen.value)event.stopPropagation()}
const emit=defineEmits<{'update:modelValue':[value:string]}>()
const date=computed(()=>props.modelValue.slice(0,10))
const time=computed(()=>props.modelValue.slice(11,16)||'09:00')
const slots=computed(()=>{const values=Array.from({length:96},(_,index)=>String(Math.floor(index/4)).padStart(2,'0')+':'+String(index%4*15).padStart(2,'0'));return [...new Set([...values,time.value])].sort()})
function update(day:string,hour:string){emit('update:modelValue',props.dateOnly?day:day+'T'+hour)}
</script>
<template>
  <div @keydown="stopSelectKeys" class="mb-4.5 grid min-w-0 gap-2.5" :class="dateOnly ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_98px] max-[380px]:grid-cols-[minmax(0,1fr)_86px]'">
    <label class="grid min-w-0 gap-2 text-[11px] font-semibold">{{label}}
      <UInput class="w-full min-w-0" type="date" :aria-label="label+' — data'" :model-value="date" min="2020-01-01" max="2100-12-31" :disabled="disabled" required @update:model-value="update(String($event ?? ''),time)" />
    </label>
    <label v-if="!dateOnly" class="grid min-w-0 gap-2 text-[11px] font-semibold">Horário
      <USelect class="w-full" :portal="false" :aria-label="label+' — horário'" :model-value="time" :items="slots" :disabled="disabled" @update:model-value="update(date,String($event))" @update:open="selectOpen=$event" />
    </label>
  </div>
</template>
