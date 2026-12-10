<script setup lang="ts">
const emit = defineEmits<{ done: []; finished: [] }>()
let timer: ReturnType<typeof setTimeout> | undefined
// Keep completion independent of animation events, including when motion is hidden.
onMounted(() => {
  timer = setTimeout(() => {
    emit('done')
    emit('finished')
  }, 1500)
})
onBeforeUnmount(() => clearTimeout(timer))
</script>
<template>
  <Teleport to="body">
    <div class="sent-flight pointer-events-none fixed inset-0 z-[500] overflow-hidden motion-reduce:hidden" aria-hidden="true">
      <div class="absolute left-1/2 top-1/2 size-[70px] rounded-full border border-solid border-(--blue) animate-mail-flight-ripple"></div>
      <div class="absolute left-1/2 top-1/2 size-[58px] drop-shadow-[0_6px_12px_#1556cf30] animate-mail-send-plane">
        <svg viewBox="0 0 64 64" class="size-full overflow-visible stroke-(--blue) stroke-2 [stroke-linejoin:round]">
          <path class="fill-(--surface)" d="M5 27 59 6 38 60 27 37 5 27Z" />
          <path class="fill-none" d="M59 6 27 37M27 37l11 23M27 37 5 27" />
        </svg>
        <span class="absolute top-3/4 right-[65%] h-0.5 w-[70px] origin-right -rotate-[42deg] bg-[linear-gradient(90deg,transparent,var(--blue))] opacity-40"></span>
      </div>
    </div>
  </Teleport>
</template>

