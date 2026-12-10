export type ComposeInput = { to: string; cc: string; bcc: string; subject: string; text: string; requestId: string; originalId?: string; replyType?: 'r' | 'w'; draftId?: string }
export function validateFiles(value: unknown): { name: string; data: Buffer }[] {
  if (!Array.isArray(value) || value.length > 10) throw new Error('Limite de 10 anexos')
  let total = 0
  return value.map(file => {
    if (!file || typeof file !== 'object' || typeof file.name !== 'string' || !file.name.trim() || file.name.length > 240 || /[\x00-\x1f\x7f/\\]/.test(file.name) || typeof file.base64 !== 'string' || file.base64.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(file.base64)) throw new Error('Anexo invalido')
    // Reject oversized input before decoding; canonical re-encoding checks padding.
    if (file.base64.length > 13_333_336) throw new Error('Limite total de anexos: 10 MB')
    const data = Buffer.from(file.base64, 'base64')
    if (data.toString('base64') !== file.base64) throw new Error('Anexo invalido')
    total += data.length
    if (total > 10_000_000) throw new Error('Limite total de anexos: 10 MB')
    return { name: file.name, data }
  })
}
export function recipients(value: unknown): string[] {
  if (typeof value !== 'string' || value.length > 12000 || /[\r\n]/.test(value)) throw new Error('Destinatarios invalidos')
  const items = value.split(/[;,]/).map(x => x.trim()).filter(Boolean)
  if (items.some(x => x.length > 254 || !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9.-]*[a-zA-Z0-9])?\.[a-zA-Z]{2,}$/.test(x))) throw new Error('Use enderecos de e-mail separados por virgula ou ponto e virgula')
  return [...new Set(items.map(x => x.toLowerCase()))]
}
export function validateCompose(value: any, draft = false) {
  if (!value || typeof value !== 'object') throw new Error('Mensagem invalida')
  const to = recipients(value.to), cc = recipients(value.cc), bcc = recipients(value.bcc)
  if ((!draft && !to.length && !cc.length && !bcc.length) || to.length + cc.length + bcc.length > 100) throw new Error('Informe entre 1 e 100 destinatarios')
  if (typeof value.subject !== 'string' || /[\r\n\0]/.test(value.subject)) throw new Error('Assunto invalido')
  if (typeof value.text !== 'string' || value.text.length > 200000) throw new Error('Mensagem acima do limite de 200 mil caracteres')
  if(value.html!==undefined&&(typeof value.html!=='string'||value.html.length>4000000))throw new Error('HTML acima do limite de 4 milhoes de caracteres')
  if (typeof value.requestId !== 'string' || !/^[a-f0-9-]{36}$/i.test(value.requestId)) throw new Error('Identificador de envio invalido')
  if (value.originalId && !/^\d+$/.test(value.originalId)) throw new Error('Mensagem original invalida')
  if (value.draftId && !/^\d+$/.test(value.draftId)) throw new Error('Rascunho invalido')
  if (value.replyType && !['r','w'].includes(value.replyType)) throw new Error('Tipo de resposta invalido')
  return { to, cc: cc.filter(x => !to.includes(x)), bcc: bcc.filter(x => !to.includes(x) && !cc.includes(x)), subject: value.subject, text: value.text, html:value.html as string|undefined, requestId: value.requestId as string, originalId: value.originalId as string | undefined, replyType: value.replyType as string | undefined, draftId: value.draftId as string | undefined }
}
export function uploadId(response: string): string {
  const match = response.trim().match(/^200,'[^']*',('([^']+)'|\[.*\])$/s)
  if (!match) throw new Error('Upload recusado pelo serviço de e-mail')
  if (match[2] && /^[a-zA-Z0-9_:.,-]+$/.test(match[2])) return match[2]
  const items = JSON.parse(match[1]!)
  const ids = Array.isArray(items) ? items.map(x => x.aid) : []
  if (!ids.length || ids.some(x => typeof x !== 'string' || !/^[a-zA-Z0-9_:.-]+$/.test(x))) throw new Error('Resposta de upload invalida')
  return ids.join(',')
}
