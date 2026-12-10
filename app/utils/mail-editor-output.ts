// Tiptap needs a text block in each cell while editing. Plain wrappers around a
// logo or spacer must not add the receiving mail client's default paragraph margins.
export function mailEditorOutput(html:string):string {
  const template=document.createElement('template')
  template.innerHTML=html
  template.content.querySelectorAll('img[data-ntl-source]').forEach(image=>{
    image.setAttribute('src',image.getAttribute('data-ntl-source')||'')
    image.removeAttribute('data-ntl-source')
  })
  template.content.querySelectorAll('td > p:only-child,th > p:only-child').forEach(p=>{
    if(p.attributes.length || p.closest('table')?.getAttribute('role')!=='presentation')return
    if(p.childNodes.length===1 && (p.firstElementChild?.tagName==='IMG' || !p.textContent?.trim())){
      p.replaceWith(...p.childNodes)
    }
  })
  return template.innerHTML
}
