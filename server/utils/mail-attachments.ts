export function attachmentDisposition(name: string, inline = false): string {
  const safe = name.replace(/[\x00-\x1f\x7f/\\]/g, '_').slice(0, 240) || 'anexo'
  const ascii = safe.replace(/[^a-zA-Z0-9._ -]/g, '_')
  const encoded = encodeURIComponent(safe).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encoded}`
}
export function safeImage(type: string, data: Buffer): boolean {
  if (type === 'image/png') return data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
  if (type === 'image/jpeg') return data[0] === 255 && data[1] === 216 && data[2] === 255
  if (type === 'image/gif') return /^GIF8[79]a$/.test(data.subarray(0,6).toString('ascii'))
  if (type === 'image/webp') return data.subarray(0,4).toString('ascii') === 'RIFF' && data.subarray(8,12).toString('ascii') === 'WEBP'
  return false
}
