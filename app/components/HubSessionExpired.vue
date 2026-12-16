<script setup lang="ts">
const dialog = ref<HTMLDialogElement | null>(null)
let reloading = false

function reload() {
  if (reloading) return
  reloading = true
  // An editor's native unsaved-changes prompt can cancel navigation.
  window.addEventListener('beforeunload', event => {
    if (event.defaultPrevented) reloading = false
  }, { once: true })
  window.location.reload()
}

function backdropClick(event: MouseEvent) {
  const rect = dialog.value?.getBoundingClientRect()
  if (rect && (event.clientX < rect.left || event.clientX > rect.right ||
      event.clientY < rect.top || event.clientY > rect.bottom)) reload()
}

onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" role="alertdialog" aria-modal="true" aria-labelledby="session-expired-title"
      aria-describedby="session-expired-info session-expired-warning"
      class="pointer-events-auto m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[430px] rounded-2xl border-0 bg-[var(--surface)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[#081426]/55 backdrop:backdrop-blur-sm"
      @cancel.prevent @keydown.stop @click.self="backdropClick">
      <section class="p-6 sm:p-7">
        <div class="flex items-center gap-3">
          <UIcon name="i-lucide-clock" class="size-6 shrink-0 text-[var(--blue)]" aria-hidden="true" />
          <h2 id="session-expired-title" class="text-xl font-semibold">Sessão encerrada</h2>
        </div>
        <p id="session-expired-info" class="mt-4 text-sm leading-relaxed">
          Sua sessão no Hub expirou. Isso pode acontecer após um período de inatividade.
          Recarregue a página para entrar novamente.
        </p>
        <p id="session-expired-warning" class="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          Clicar fora desta janela também recarrega a página. Alterações não salvas podem ser perdidas.
        </p>
        <footer class="mt-6 flex justify-end">
          <UButton type="button" autofocus icon="i-lucide-refresh-cw" class="min-h-11 px-5" @click="reload">
            Recarregar página
          </UButton>
        </footer>
      </section>
    </dialog>
  </Teleport>
</template>
