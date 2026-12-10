import { publicImageUrl } from '~~/shared/mail-image-url'
import { safeMailStyle } from './mail-editor-formatting.ts'

const allowed = new Set('p br div span strong b em i u s blockquote pre code h1 h2 h3 ul ol li hr a img table thead tbody tfoot tr td th colgroup col'.split(' '))
const drop = new Set('script style title base link meta iframe object embed svg math template noscript form input textarea button select'.split(' '))
const attrs:Record<string,Record<string,RegExp>>={
  table:{width:/^\d{1,4}%?$/,cellpadding:/^\d{1,2}$/,cellspacing:/^\d{1,2}$/,border:/^\d{1,2}$/,role:/^(presentation|none|table)$/,bgcolor:/^#[\da-f]{3,8}$/i},
  td:{colspan:/^[1-9]\d?$/,rowspan:/^[1-9]\d?$/,width:/^\d{1,4}%?$/,height:/^\d{1,4}%?$/,align:/^(left|right|center)$/,valign:/^(top|middle|bottom|baseline)$/,bgcolor:/^#[\da-f]{3,8}$/i},
  img:{width:/^\d{1,4}$/,height:/^\d{1,4}$/},
}
attrs.th=attrs.td!
export const SIGNATURE_HTML_LIMIT=300_000

/** Parse into a disconnected template. Only recreated, allowlisted markup ever reaches
 * the live editor. An HTML file is not navigated to, executed or uploaded. Server
 * sanitization still applies independently when saving and sending. */
export function signatureInputHtml(source:string):string {
  if(source.length>SIGNATURE_HTML_LIMIT)return ''
  const template=document.createElement('template')
  template.innerHTML=source
  const output=document.createElement('template')
  // Create all nodes in the inert template document, including img[src].
  const inert=output.content.ownerDocument
  const visit=(node:ChildNode,target:ParentNode,depth:number)=>{
    if(depth>100)return
    if(node.nodeType===3){target.appendChild(inert.createTextNode(node.textContent||''));return}
    if(node.nodeType!==1)return
    const el=node as HTMLElement, tag=el.tagName.toLowerCase()
    if(drop.has(tag))return
    if(!allowed.has(tag)){for(const child of el.childNodes)visit(child,target,depth+1);return}
    const copy=inert.createElement(tag)
    const style=safeMailStyle(el)
    if(style)copy.setAttribute('style',style)
    for(const [key,pattern] of Object.entries(attrs[tag]||{})){
      const value=el.getAttribute(key)
      if(value!==null && pattern.test(value))copy.setAttribute(key,value)
    }
    if(tag==='img'){
      const url=publicImageUrl(el.getAttribute('src')||'')
      const alt=el.getAttribute('alt')||''
      if(!url){target.appendChild(inert.createTextNode(alt));return}
      copy.setAttribute('src',url);copy.setAttribute('alt',alt)
    }else if(tag==='a'){
      const href=el.getAttribute('href')||''
      if(/^(?:https?:\/\/|mailto:|tel:)/i.test(href))copy.setAttribute('href',href)
    }
    target.appendChild(copy)
    for(const child of el.childNodes)visit(child,copy,depth+1)
  }
  for(const node of template.content.childNodes)visit(node,output.content,0)
  const hasContent=Boolean(output.content.textContent?.trim() || output.content.querySelector('img'))
  return hasContent ? output.innerHTML : ''
}
