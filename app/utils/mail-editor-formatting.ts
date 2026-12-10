import { Extension, Mark, Node } from '@tiptap/core'

const safeStyle = (element: HTMLElement) => {
  const style = element.getAttribute('style') || ''
  return /url\s*\(|expression|@|\\|[<>]/i.test(style) ? null : style || null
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
    attributes: { presentation: { default: false,
      parseHTML: element => element.getAttribute('role') === 'presentation',
      renderHTML: attributes => attributes.presentation ? { role: 'presentation' } : {} } },
  }],
})
