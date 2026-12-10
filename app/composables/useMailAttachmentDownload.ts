export function useMailAttachmentDownload() {
  const toast = useHubToast()
  const downloading = ref(false)
  async function downloadAttachment(url: string, name: string) {
    if (downloading.value) return
    downloading.value = true
    try {
      const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/octet-stream' } })
      if (response.status === 401) {
        toast.show('Sua sessão de correio não está disponível. Entre novamente e tente baixar o anexo.', 'error')
        return
      }
      if (!response.ok || !response.headers.get('Content-Disposition')?.startsWith('attachment;')) {
        throw new Error('Download indisponível')
      }
      const objectUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = name
      link.click()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000)
    } catch {
      toast.show('Não foi possível baixar o anexo. Tente novamente.', 'error')
    } finally {
      downloading.value = false
    }
  }
  return { downloading, downloadAttachment }
}
