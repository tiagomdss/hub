import { ref } from 'vue'

function unauthorized(error: unknown) {
  const e = error as { statusCode?: number; status?: number; response?: { status?: number } } | null
  return (e?.response?.status ?? e?.statusCode ?? e?.status) === 401
}

// A 401 from an app (e.g. Carbonio SOAP) isn't proof that the Hub cookie expired.
// Ask only the local session endpoint, never repeat the action that failed.
export function createHubSessionMonitor(probe: () => Promise<unknown>) {
  const expired = ref(false)
  let account = ''
  let generation = 0
  let checking: Promise<boolean> | undefined

  function setAccount(owner: string) {
    if (owner === account) return
    account = owner
    generation++
    checking = undefined
    expired.value = false
  }

  function check(): Promise<boolean> {
    if (!account || expired.value) return Promise.resolve(expired.value)
    if (checking) return checking
    const current = generation
    checking = probe().then(() => false, error => {
      if (generation !== current || !unauthorized(error)) return false
      expired.value = true
      return true
    }).finally(() => {
      if (generation === current) checking = undefined
    })
    return checking
  }

  function confirmExpiry(error: unknown) {
    return unauthorized(error) ? check() : Promise.resolve(false)
  }

  return { expired, setAccount, check, confirmExpiry }
}
