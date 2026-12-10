import { shallowRef } from 'vue'
import type { ExternalHubApp } from '~~/shared/external-hub-app'

type NavigationPorts = {
  catalog: (id?: string) => Promise<{apps: ExternalHubApp[]}>
  origin: () => string
  hash: () => string
  replaceWithMail: () => void
}

// A hash contains an identifier only. URLs and embed mode must always come from the authenticated catalog.
export function useExternalHubNavigation(ports: NavigationPorts) {
  const apps = shallowRef<ExternalHubApp[]>([])
  const active = shallowRef<ExternalHubApp | null>(null)
  const opening = shallowRef(false)
  let owner = '', ready = false, accountRevision = 0, routeRevision = 0
  const externalRoute = (hash: string) => hash.startsWith('#app/')
  function usable(app: ExternalHubApp) {
    try {
      const url = new URL(app.url)
      return app.id.length <= 48 && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(app.id) && !!app.label && url.protocol === 'https:' &&
        !url.username && !url.password && (app.mode === 'new-tab' || (app.mode === 'embed' && url.origin !== ports.origin()))
    } catch { return false }
  }
  function clearSelection() { ++routeRevision; active.value = null; opening.value = false }
  function syncHash(hash: string) {
    clearSelection()
    if (!externalRoute(hash)) return false
    // On a direct link, wait for normal sign-in and the account's own catalog before resolving it.
    if (!owner || !ready) return true
    const id = hash.slice(5)
    if (!apps.value.some(app => app.id === id && app.mode === 'embed')) { ports.replaceWithMail(); return true }
    opening.value = true
    const revision = routeRevision
    void (async () => {
      try {
        const detail = await ports.catalog(id)
        if (revision !== routeRevision || ports.hash() !== hash) return
        const app = detail.apps.find(item => item.id === id && item.mode === 'embed' && usable(item))
        if (!app) throw new Error('Unavailable')
        active.value = app
        opening.value = false
      } catch {
        if (revision !== routeRevision || ports.hash() !== hash) return
        opening.value = false
        apps.value = apps.value.filter(item => item.id !== id)
        ports.replaceWithMail()
      }
    })()
    return true
  }
  async function setAccount(account: string) {
    const previous = owner
    clearSelection(); ++accountRevision
    owner = account; apps.value = []; ready = false
    if (!account) { if (previous && externalRoute(ports.hash())) ports.replaceWithMail(); return }
    const revision = accountRevision
    try {
      const result = await ports.catalog()
      if (accountRevision !== revision) return
      apps.value = result.apps.filter(usable)
    } catch { /* Failure hides optional apps; it must never block the rest of the Hub. */ }
    if (accountRevision !== revision) return
    ready = true
    if (externalRoute(ports.hash())) syncHash(ports.hash())
  }
  function dispose() { ++accountRevision; clearSelection(); apps.value = []; owner = ''; ready = false }
  return { apps, active, opening, syncHash, setAccount, dispose }
}
