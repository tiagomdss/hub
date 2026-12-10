export function spamSenderTarget(action:string, source?:string, destination?:string) {
  if (action === 'spam' || (action === 'move' && destination === '4' && source !== '4')) return 'blocked'
  if (source === '4' && (action === 'notSpam' || (action === 'move' && destination && !['3','4'].includes(destination)))) return 'allowed'
}

export function spamSenderNotice(target?:string) {
  if (target === 'blocked') return ' Os remetentes serão bloqueados e removidos dos permitidos.'
  if (target === 'allowed') return ' Os remetentes serão removidos dos bloqueados e passarão a contornar o filtro de spam.'
  return ''
}
