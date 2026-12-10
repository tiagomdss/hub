import { Extension, Mark, Node, type Attribute } from '@tiptap/core'
import { mailLayoutStyles } from '~~/shared/mail-formatting'

const allowedStyles:Record<string,RegExp[]> = mailLayoutStyles
export function safeMailStyle(element: HTMLElement) {
  const styles:string[] = []
  for (const declaration of (element.getAttribute('style') || '').split(';')) {
    const colon=declaration.indexOf(':')
    if (colon < 1) continue
    const key=declaration.slice(0,colon).trim().toLowerCase()
    const value=declaration.slice(colon+1).trim()
    if (Object.hasOwn(allowedStyles,key) && allowedStyles[key]!.some(rule => rule.test(value))) styles.push(key+':'+value)
  }
  return styles.join(';') || null
}
const safeStyle = safeMailStyle
function layoutAttributes(rules:Record<string,RegExp>):Record<string,Partial<Attribute>> {
  return Object.fromEntries(Object.entries(rules).map(([key,rule])=>[key,{
    default:null,parseHTML:(element:HTMLElement)=>{
      const value=element.getAttribute(key)
      return value!==null && rule.test(value) ? value : null
    },
  }]))
}
const dimension=/^(?:[0-9]{1,4}|[0-9]{1,3}%)$/
const color=/^#[a-f0-9]{3,8}$/i
const align=/^(?:left|right|center)$/i
function layoutTable(element:HTMLElement) {
  const role=element.getAttribute('role')
  if(role==='presentation'||role==='none')return true
  if(role||element.querySelector(':scope > caption,:scope > thead,:scope > tbody > tr > th'))return false
  if(element.parentElement?.closest('table[role="presentation"],table[role="none"]'))return true
  // A role is sometimes lost on the clipboard. Only infer it from an explicitly
  // borderless nested email layout with a logo, not from ordinary data tables.
  const outer=element.closest('table[border="0"][cellpadding="0"][cellspacing="0"]')
  return !!(outer && (outer.querySelector('table img') || outer.parentElement?.closest('table[border="0"]')?.querySelector('img')))
}
const blockChildren = (element: HTMLElement) =>
  !!element.querySelector('div,p,table,ul,ol,blockquote,pre,h1,h2,h3,h4,h5,h6')

export const MailStyledText = Node.create({
  name: 'mailStyledText', group: 'block', content: 'inline*', priority: 60,
  parseHTML: () => [{ tag: 'div[style]', getAttrs: element =>
    element.hasAttribute('data-ntl-signature') || blockChildren(element) ? false : null }],
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
})
export const MailStyledBlock = Node.create({
  name: 'mailStyledBlock', group: 'block', content: 'block*', priority: 60,
  parseHTML: () => [{ tag: 'div[style]', getAttrs: element =>
    element.hasAttribute('data-ntl-signature') || !blockChildren(element) ? false : null }],
  renderHTML: ({ HTMLAttributes }) => ['div', HTMLAttributes, 0],
})
export const MailSpan = Mark.create({
  name: 'mailSpan',
  addAttributes: () => ({ style: { default: null, parseHTML: safeStyle,
    renderHTML: attributes => attributes.style ? { style: attributes.style } : {} } }),
  parseHTML: () => [{ tag: 'span[style]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
})
export const MailStyles = Extension.create({
  name: 'mailStyles',
  addGlobalAttributes: () => [{
    types: ['paragraph','heading','table','tableRow','tableCell','tableHeader','image','link','mailStyledText','mailStyledBlock'],
    attributes: { mailStyle: { default: null, parseHTML: safeStyle,
      renderHTML: attributes => attributes.mailStyle ? { style: attributes.mailStyle } : {} } },
  }, {
    types: ['table'],
    attributes: { ...layoutAttributes({width:dimension,cellpadding:/^\d{1,2}$/,cellspacing:/^\d{1,2}$/,border:/^\d{1,2}$/,bgcolor:color,align}), presentation: { default: false,
      parseHTML: layoutTable,
      renderHTML: attributes => attributes.presentation ? { role: 'presentation' } : {} } },
  }, {
    types:['tableCell','tableHeader'],
    attributes:layoutAttributes({width:dimension,height:dimension,valign:/^(top|middle|bottom|baseline)$/i,bgcolor:color}),
  }],
})
