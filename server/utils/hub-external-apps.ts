import { hubApps } from '../../shared/hub-apps.ts'
import { externalHubIcons, type ExternalHubApp, type ExternalHubAppIcon } from '../../shared/external-hub-app.ts'

type PilotConfig = Partial<Record<'enabled' | 'accounts' | 'origins' | 'embedOrigins' | 'hubOrigin' | 'catalog', unknown>>
const reserved = new Set<string>(hubApps.flatMap(app => [app.id, app.hash.slice(1)]))
const keys = new Set(['id', 'label', 'description', 'url', 'mode', 'icon', 'accounts'])
const slug = (id: unknown): id is string =>
  typeof id === 'string' && id.length <= 48 && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) && !reserved.has(id)
const record = (v: unknown): v is Record<string,unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

function account(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 254 || /\s/.test(raw)) return null
  const [local, domain, ...extra] = raw.toLowerCase().split('@')
  if (!local || !domain || extra.length || local.length > 64 ||
      !/^[a-z0-9_%+-]+(?:\.[a-z0-9_%+-]+)*$/.test(local)) return null
  const labels = domain.split('.')
  if (labels.length < 2 || labels.some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))) return null
  return local + '@' + domain
}

/** Invalid or oversized allowlists authorize nothing; no globs, suffixes or group lookup. */
function exactSet(value: unknown, normalize: (raw: unknown) => string | null): Set<string> {
  const list = typeof value === 'string' && value.length <= 16_384 ? value.split(',').map(s => s.trim()) : value
  const result = new Set<string>()
  if (!Array.isArray(list) || list.length > 128) return result
  for (const item of list) {
    const valid = normalize(item)
    if (!valid) return new Set()
    result.add(valid)
  }
  return result
}

function httpsUrl(raw: unknown): URL | null {
  // Fixed application landing paths only. This pilot does not accept parameters,
  // fragments, templates, encoded delimiters, userinfo or redirect URLs.
  if (typeof raw !== 'string' || raw.length > 1024 ||
      !/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[a-z0-9._~/-]*)?$/i.test(raw) ||
      /\s/.test(raw) || /(?:^|\/)\.{1,2}(?:\/|$)/.test(raw)) return null
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && !url.username && !url.password ? url : null
  } catch { return null }
}

function exactOrigin(raw: unknown): string | null {
  const url = httpsUrl(raw)
  return url && url.pathname === '/' ? url.origin : null
}

function catalog(raw: unknown): unknown[] {
  if (typeof raw === 'string') {
    if (!raw || raw.length > 65_536) return []
    try { raw = JSON.parse(raw) } catch { return [] }
  }
  return Array.isArray(raw) && raw.length <= 64 ? raw : []
}

function cleanText(v: unknown, max: number, required = false): string | null {
  if (v === undefined && !required) return ''
  if (typeof v !== 'string' || v.length > max || /[\p{Cc}\p{Cf}<>]/u.test(v)) return null
  return v.trim() || (required ? null : '')
}

export function externalAppsForAccount(email: unknown, config: PilotConfig | undefined, hubOrigin: unknown): ExternalHubApp[] {
  if (!config || !(config.enabled === true || config.enabled === 'true')) return []
  const current = account(email)
  if (!current || !exactSet(config.accounts, account).has(current)) return []
  const origins = exactSet(config.origins, exactOrigin)
  if (!origins.size) return []
  const frames = exactSet(config.embedOrigins, exactOrigin)
  // An installation without the existing public gateway can supply a private
  // workspace origin without changing the Hub's authentication/LDAP middleware.
  const existing = exactOrigin(hubOrigin), workspace = exactOrigin(config.hubOrigin)
  const hub = hubOrigin ? (config.hubOrigin && workspace !== existing ? null : existing) : workspace
  const rows = catalog(config.catalog)
  const ids = new Map<string, number>()
  for (const row of rows) if (record(row) && slug(row.id)) ids.set(row.id, (ids.get(row.id) ?? 0) + 1)
  const result: ExternalHubApp[] = []
  for (const row of rows) {
    if (!record(row) || !slug(row.id) || ids.get(row.id) !== 1 || Object.keys(row).some(k => !keys.has(k))) continue
    // Entry-specific restrictions can narrow global eligibility but never widen it.
    if ('accounts' in row && (!Array.isArray(row.accounts) || !exactSet(row.accounts, account).has(current))) continue
    const label = cleanText(row.label, 70, true), description = cleanText(row.description, 180)
    const url = httpsUrl(row.url)
    if (!label || description === null || !url || !origins.has(url.origin)) continue
    if (row.mode !== undefined && row.mode !== 'new-tab' && row.mode !== 'embed') continue
    const mode = row.mode === 'embed' && hub && hub !== url.origin && frames.has(url.origin) ? 'embed' : 'new-tab'
    const icon = externalHubIcons.includes(row.icon as ExternalHubAppIcon) ? row.icon as ExternalHubAppIcon : 'globe'
    result.push({ id:row.id, label, description, url:url.href, mode, icon })
  }
  return result
}

/** A missing/forbidden id has the same response; callers cannot supply URLs or principals. */
export function resolveExternalAppsRequest(email: unknown, config: PilotConfig | undefined, hubOrigin: unknown, query: Record<string, unknown>): {apps:ExternalHubApp[]} | null {
  if (Object.keys(query).some(k => k !== 'id') || ('id' in query && !slug(query.id))) return null
  const apps = externalAppsForAccount(email, config, hubOrigin)
  if (query.id === undefined) return { apps }
  const app = apps.find(a => a.id === query.id)
  return app ? { apps:[app] } : null
}
