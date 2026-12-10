export type SearchFilters = { from?: string; to?: string; subject?: string; content?: string; after?: string; before?: string; unread?: string; attachment?: string }
export function mailSearch(folder: string, search = '', field = 'all', filters: SearchFilters = {}): string {
  if (!/^\d+$/.test(folder)) throw new Error('Pasta invalida')
  if (search.length > 200 || !['all', 'from', 'to', 'subject', 'content'].includes(field)) throw new Error('Pesquisa invalida')
  // The UI accepts literal text, never arbitrary Carbonio search operators.
  const literal = search.replace(/["\\\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim()
  const clauses = [`inid:"${folder}"`]
  const fields = field === 'all' ? ['from', 'to', 'subject', 'content'] : [field]
  if (literal) clauses.push(`(${fields.map(f => `${f}:"${literal}"`).join(' OR ')})`)
  for (const key of ['from','to','subject','content'] as const) {
    const value = filters[key] || ''
    if (value.length > 200) throw new Error('Filtro muito longo')
    const clean = value.replace(/["\\\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim()
    if (clean) clauses.push(`${key}:"${clean}"`)
  }
  for (const key of ['after','before'] as const) {
    const value = filters[key]
    if (!value) continue
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(value).toISOString().slice(0,10) !== value) throw new Error('Data invalida')
    const [year,month,day] = value.split('-')
    clauses.push(`${key}:${month}/${day}/${year}`)
  }
  if (filters.after && filters.before && filters.after >= filters.before) throw new Error('Periodo invalido')
  for (const key of ['unread','attachment'] as const) if (filters[key] && !['0','1'].includes(filters[key]!)) throw new Error('Filtro invalido')
  if (filters.unread === '1') clauses.push('is:unread')
  if (filters.attachment === '1') clauses.push('has:attachment')
  return clauses.join(' AND ')
}
