import sanitizeHtml from 'sanitize-html'
import {publicImageUrl} from '../../shared/mail-image-url.ts'
export function cleanMailHtml(input: string, id: string, parts: { cid: string; part: string }[], remote: boolean) {
  let blockedImages = 0
  const html = sanitizeHtml(input, {
    allowedTags: ['center','p','br','div','span','b','strong','i','em','u','s','blockquote','pre','code','h1','h2','h3','h4','h5','h6','ul','ol','li','table','thead','tbody','tfoot','tr','td','th','hr','a','img'],
    allowedAttributes: { '*': ['style'], a: ['href','title','target','rel'], img: ['src','alt','width','height'], table:['align','role','width','cellspacing','cellpadding'], td: ['colspan','rowspan','align','bgcolor'], th: ['colspan','rowspan','align','bgcolor'] },
    allowedSchemes: ['https','http','mailto'], allowProtocolRelative: false,
    allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/], 'font-weight': [/^(bold|normal|[1-9]00)$/], 'font-family':[/^[a-z ,"'-]+$/i], 'font-size': [/^(\d{1,2})(px|pt)$/], 'line-height':[/^\d(\.\d{1,2})?$/,/^\d{1,2}(px|pt)$/], 'color': [/^#[0-9a-f]{3,8}$/i,/^rgb\([\d, ]+\)$/], 'background':[/^#[0-9a-f]{3,8}$/i,/^rgb\([\d, ]+\)$/], 'background-color': [/^#[0-9a-f]{3,8}$/i,/^rgb\([\d, ]+\)$/], 'padding': [/^(?:\d{1,3}(?:px|pt)|0)(?: (?:\d{1,3}(?:px|pt)|0)){0,3}$/], 'margin':[/^(?:\d{1,3}(?:px|pt)|0|auto)(?: (?:\d{1,3}(?:px|pt)|0|auto)){0,3}$/], 'margin-left':[/^(?:\\d{1,3}(?:px|pt)|0|auto)$/], 'margin-right':[/^(?:\\d{1,3}(?:px|pt)|0|auto)$/], 'margin-top':[/^\d{1,3}px$/], 'margin-bottom':[/^\d{1,3}px$/], 'width':[/^\d{1,4}(px|%)$/], 'height':[/^\d{1,4}(px|pt|%)$/,/^auto$/], 'max-height':[/^\d{1,4}(px|pt)$/], 'max-width':[/^\d{1,4}(px|%)$/], 'border':[/^\d{1,2}px solid #[0-9a-f]{3,8}$/i], 'border-bottom':[/^\d{1,2}px solid #[0-9a-f]{3,8}$/i], 'border-radius':[/^\d{1,2}px(?: \d{1,2}px| 0){0,3}$/], 'vertical-align':[/^(top|middle|bottom)$/], 'white-space':[/^(normal|pre-wrap)$/], 'word-break':[/^(break-word|break-all|normal)$/], 'letter-spacing':[/^\d{1,2}px$/], 'text-decoration':[/^(none|underline)$/], 'display':[/^(block|inline|inline-block)$/], 'border-collapse': [/^(collapse|separate)$/] } },
    transformTags: {
      a: (_tag, attrs) => ({ tagName: 'a', attribs: { href: /^(https?:\/\/|mailto:)/i.test(attrs.href || '') ? attrs.href! : '', title: attrs.title || '', style:attrs.style||'', target: '_blank', rel: 'noopener noreferrer' } }),
      img: (_tag, attrs): sanitizeHtml.Tag => {
        const source = attrs.src || attrs.dfsrc || ''
        let src = ''
        if (source.toLowerCase().startsWith('cid:')) {
          let cid=source.slice(4);try{cid=decodeURIComponent(cid)}catch{}
          const part = parts.find(p => p.cid.toLowerCase() === cid.replace(/^<|>$/g,'').toLowerCase())
          if (part) src = `/api/mail/image?id=${encodeURIComponent(id)}&part=${encodeURIComponent(part.part)}`
        } else if (/^https:\/\//i.test(source)) {
          try {
            if (remote) src = publicImageUrl(source)||''
          } catch { /* Invalid resource URLs remain blocked. */ }
        }
        if (!src) { blockedImages++; return { tagName: 'span', attribs: {}, text: attrs.alt&&attrs.alt.trim() ? `[Imagem: ${attrs.alt}]` : '' } }
        const dimensions:Record<string,string>={}
        for(const key of ['width','height'])if(/^\d{1,4}$/.test(attrs[key]||'')&&Number(attrs[key])>0&&Number(attrs[key])<=4000)dimensions[key]=attrs[key]!
        return { tagName: 'img', attribs: { src, alt: attrs.alt || 'Imagem da mensagem',style:attrs.style||'',...dimensions } }
      },
    },
  })
  return { html, blockedImages }
}
