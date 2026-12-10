const format = new Intl.NumberFormat('pt-BR')

/** The folder might be newer/older than the page. Use its count only for an
 * unfiltered non-grouped query and only when consistent with the current range.
 * A populated terminal page independently gives the exact size of this query.
 */
export function mailPageLabel(options: {
  offset: number; length: number; more: boolean; grouped: boolean; filtered: boolean; folderTotal?: number
}): string {
  const { offset, length, more, grouped, filtered, folderTotal } = options
  const unit = grouped ? 'Conversas' : 'Mensagens'
  if (!length) {
    if (!offset && !more) return grouped ? '0 conversas' : '0 mensagens'
    return grouped ? 'Nenhuma conversa nesta página' : 'Nenhuma mensagem nesta página'
  }
  const end = offset + length
  const total = !more ? end
    : !grouped && !filtered && typeof folderTotal === 'number' && Number.isSafeInteger(folderTotal) && folderTotal > end
      ? folderTotal : undefined
  return unit + ' ' + format.format(offset + 1) + '–' + format.format(end)
    + (total === undefined ? '' : ' de ' + format.format(total))
}
