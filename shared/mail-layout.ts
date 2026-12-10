// Authored HTML layouts must not receive the plain-message theme overrides.
export function hasMailLayout(html:string){
  return /<table\b|\bbgcolor\s*=|\bstyle\s*=\s*["'][^"']*\bbackground(?:-color)?\s*:/i.test(html)
}
