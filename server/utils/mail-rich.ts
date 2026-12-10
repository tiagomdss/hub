import sanitizeHtml from 'sanitize-html'
import {publicImageUrl} from '../../shared/mail-image-url.ts'
import {mailLayoutStyles} from '../../shared/mail-formatting.ts'
export function outgoingHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags:['p','br','div','span','strong','b','em','i','u','s','blockquote','pre','code','h1','h2','h3','ul','ol','li','hr','a','img','table','thead','tbody','tfoot','tr','td','th','colgroup','col'],
    allowedAttributes:{'*':['style'],a:['href','target','rel'],img:['src','alt','title','width','height'],table:['width','cellpadding','cellspacing','border','role','align','bgcolor'],td:['colspan','rowspan','width','height','colwidth','valign','align','bgcolor'],th:['colspan','rowspan','width','height','colwidth','valign','align','bgcolor'],col:['span','width']},allowedSchemes:['https','http','mailto','tel','cid'],allowProtocolRelative:false,
    allowedStyles:{'*':mailLayoutStyles},
    transformTags:{a:(_tag,attrs)=>({tagName:'a',attribs:{href:/^(https?:\/\/|mailto:|tel:)/i.test(attrs.href||'')?attrs.href!:'',style:attrs.style||'',target:'_blank',rel:'noopener noreferrer'}}),img:(_tag,attrs)=>{
      const src=attrs.src||attrs.dfsrc||''
      let safe=/^cid:[^\s<>"']+$/i.test(src)
      safe ||= !!publicImageUrl(src)
      return safe?{tagName:'img',attribs:{src,alt:attrs.alt||'',style:attrs.style||'',...(attrs.width&&/^\d+$/.test(attrs.width)?{width:attrs.width}:{}),...(attrs.height&&/^\d+$/.test(attrs.height)?{height:attrs.height}:{})}}:{tagName:'span',attribs:{},text:attrs.alt||'[Imagem bloqueada]'}
    }},
  })
}
export function draftEditorHtml(html:string,id:string,parts:{cid:string;part:string}[]){
  return sanitizeHtml(outgoingHtml(html),{allowedTags:['p','br','div','span','strong','b','em','i','u','s','blockquote','pre','code','h1','h2','h3','ul','ol','li','hr','a','img','table','thead','tbody','tfoot','tr','td','th','colgroup','col'],allowedAttributes:{'*':['style'],a:['href','target','rel'],img:['src','alt','title','width','height','data-ntl-source'],table:['width','cellpadding','cellspacing','border','role','align','bgcolor'],td:['colspan','rowspan','width','height','colwidth','valign','align','bgcolor'],th:['colspan','rowspan','width','height','colwidth','valign','align','bgcolor'],col:['span','width']},allowedSchemes:['https','http','mailto','tel','cid'],allowProtocolRelative:false,transformTags:{img:(_tag,attrs)=>{
    const cid=(attrs.src||'').replace(/^cid:/i,'')
    const part=parts.find(item=>item.cid===cid)
    return {tagName:'img',attribs:{...attrs,...(part?{src:`/api/mail/image?id=${encodeURIComponent(id)}&part=${encodeURIComponent(part.part)}`,'data-ntl-source':attrs.src!}:{})}}
  }}})
}
export function composeMime(text:string,html?:string) {
  if(!html)return [{ct:'text/plain',content:{_content:text}}]
  return [{ct:'multipart/alternative',mp:[{ct:'text/plain',content:{_content:text}},{ct:'text/html',content:{_content:outgoingHtml(html)}}]}]
}
