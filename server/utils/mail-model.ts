export type SoapNode = Record<string, any>
export function list<T>(value: T | T[] | undefined): T[] { return value == null ? [] : Array.isArray(value) ? value : [value] }
export function folders(root: SoapNode, ancestors: string[] = []): { id: string; name: string; unread: number; total?: number; ancestors: string[] }[] {
  const nodes=new Map<string,{id:string;name:string;unread:number;total?:number;parent?:string}>()
  function collect(node:SoapNode,parent?:string){
    for(const f of list<SoapNode>(node.folder)){
      const id=String(f.id)
      if(id==='14'||(f.view&&f.view!=='message'))continue
      const visible=/^\d+$/.test(id)&&id!=='1'
      const explicit=f.l===undefined||f.l===null?undefined:String(f.l)
      // Carbonio GetFolder: n = message count (u = unread, i4n includes IMAP-deleted).
      const count=typeof f.n==='number'||(typeof f.n==='string'&&/^\d+$/.test(f.n))?Number(f.n):NaN
      if(visible)nodes.set(id,{id,name:folderName(id,String(f.name)),unread:Number(f.u||0),...(Number.isSafeInteger(count)&&count>=0?{total:count}:{}),parent:explicit??parent})
      collect(f,visible?id:parent)
    }
  }
  collect(root,ancestors.at(-1))
  return [...nodes.values()].map(({parent,...folder})=>{
    const path:string[]=[],seen=new Set([folder.id])
    while(parent&&parent!=='1'&&!seen.has(parent)){
      seen.add(parent);path.unshift(parent);parent=nodes.get(parent)?.parent
    }
    return {...folder,ancestors:path}
  })
}
export function folderName(id: string, name: string) {
  const system: Record<string, string> = { '2': 'Caixa de entrada', '3': 'Lixeira', '4': 'Spam', '5': 'Enviados', '6': 'Rascunhos' }
  return system[id] || name
}
export function htmlText(part: SoapNode): string {
  if (part.cd === 'attachment' || part.filename) return ''
  if ((String(part.ct || '').split(';')[0] || '').trim().toLowerCase() === 'text/html') return typeof part.content === 'string' ? part.content : String(part.content?._content || '')
  return list<SoapNode>(part.mp).map(htmlText).find(Boolean) || ''
}
export function inlineParts(part: SoapNode): { cid: string; part: string }[] {
  const own = part.ci && /^(image\/(png|jpeg|gif|webp))$/.test(part.ct) && /^[\d.]+$/.test(String(part.part)) ? [{ cid: String(part.ci).replace(/^<|>$/g, ''), part: String(part.part) }] : []
  return [...own, ...list<SoapNode>(part.mp).flatMap(inlineParts)]
}
export function messageSummary(m: SoapNode) {
  const sender = list<SoapNode>(m.e).find(e => e.t === 'f')
  const to = list<SoapNode>(m.e).filter(e => e.t === 't').map(e => ({name:String(e.p || e.d || ''),address:String(e.a || '')}))
  return { flagged: String(m.f || '').includes('f'), id: String(m.id), subject: String(m.su || '(Sem assunto)'), sender: String(sender?.p || sender?.d || sender?.a || 'Remetente'), to, snippet: String(m.fr || ''), date: Number(m.d || 0), unread: String(m.f || '').includes('u') }
}
export function conversationSummary(c: SoapNode) {
  const id = String(c.id)
  return { ...messageSummary(c), id: String(list<SoapNode>(c.m)[0]?.id || id.replace(/^-/, '')), conversationId: id.startsWith('-') ? undefined : id, count: Math.max(1, Number(c.n) || 1), unread: Number(c.u) > 0 || String(c.f || '').includes('u') }
}
export function messageDetails(m: SoapNode) {
  const addresses = (type: string) => list<SoapNode>(m.e).filter(e => e.t === type).map(e => ({ name: String(e.p || e.d || ''), address: String(e.a || '') }))
  return { from: addresses('f'), to: addresses('t'), cc: addresses('c'), replyTo: addresses('r'), size: Math.max(0, Number(m.s) || 0), messageId: String(m.mid || '') }
}
export function attachments(part: SoapNode): { part: string; name: string; type: string; size: number; inline: boolean }[] {
  const own = part.part && (part.filename || part.cd === 'attachment') && /^\d+(\.\d+)*$/.test(String(part.part))
    ? [{ part: String(part.part), name: String(part.filename || 'anexo').replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 240), type: String(part.ct || 'application/octet-stream').toLowerCase(), size: Math.max(0, Number(part.s) || 0), inline: part.cd === 'inline' }]
    : []
  return [...own, ...list<SoapNode>(part.mp).flatMap(attachments)]
}
// Plain-text fallback excludes attachment contents.
export function visibleAttachments(part:SoapNode){
  const embedded=new Set(inlineParts(part).map(image=>image.part))
  return attachments(part).filter(file=>!file.type.startsWith('image/')||!file.inline&&!embedded.has(file.part))
}
export function plainText(part: SoapNode): string {
  if (part.cd === 'attachment' || part.filename) return ''
  if (String(part.ct || '').split(';')[0]?.trim().toLowerCase() === 'text/plain') return typeof part.content === 'string' ? part.content : String(part.content?._content || '')
  return list<SoapNode>(part.mp).map(plainText).filter(Boolean).join('\n\n')
}
