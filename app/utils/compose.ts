export type Address = { name: string; address: string }
export function replyAddresses(from: Address[] = [], to: Address[] = [], cc: Address[] = [], replyTo: Address[] = [], own = '', all = false) {
  const unique = (items: Address[]) => [...new Set(items.map(x=>x.address.trim().toLowerCase()).filter(x=>x && x!==own.toLowerCase()))]
  const primary=unique(replyTo.length?replyTo:from)
  const recipients=all?unique([...primary.map(address=>({name:'',address})),...to]):primary
  return { to:recipients.join(', '), cc:all?unique(cc).filter(x=>!recipients.includes(x)).join(', '):'' }
}
export function prefixedSubject(subject: string, forward = false) {
  return (forward?/^(fwd?|enc):/i:/^(re|res):/i).test(subject)?subject:`${forward?'Enc':'Re'}: ${subject}`
}
export function originalMessageText(text?: string, html?: string) {
  if (text?.trim()) return text
  if (!html || typeof document === 'undefined') return ''
  // Template content stays inert: never mount the original HTML in the editor.
  const template = document.createElement('template')
  template.innerHTML = html
  template.content.querySelectorAll('head,script,style,template,noscript,iframe,object,svg').forEach(node => node.remove())
  template.content.querySelectorAll('br').forEach(node => node.replaceWith('\n'))
  template.content.querySelectorAll('p,div,li,tr,blockquote,h1,h2,h3,h4,h5,h6').forEach(node => node.append('\n'))
  template.content.querySelectorAll('td,th').forEach(node => node.append(' '))
  return (template.content.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}
