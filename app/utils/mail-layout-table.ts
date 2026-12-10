import { mergeAttributes } from '@tiptap/core'
import { Table, TableCell, TableHeader } from '@tiptap/extension-table'

// The stock TableView rewrites width and builds a min-width colgroup on every update.
// Keep it for data grids. Email layout tables use the same editable cells but native layout.
export const MailTable = Table.extend({
  renderHTML(props) {
    if (!props.node.attrs.presentation) return this.parent!(props)
    return ['table', mergeAttributes(this.options.HTMLAttributes, props.HTMLAttributes), ['tbody', 0]]
  },
  addNodeView() {
    const grid = this.parent!()!
    return props => {
      if (!props.node.attrs.presentation) {
        const view=grid(props),update=view.update?.bind(view)
        // Tiptap's grid view would otherwise keep its old DOM if the signature
        // replaces a grid at the same document position.
        if(update)view.update=(node,decorations,inner)=>!node.attrs.presentation && update(node,decorations,inner)
        return view
      }
      const dom = document.createElement('table')
      for (const [key,value] of Object.entries(props.HTMLAttributes)) {
        if (value != null) dom.setAttribute(key, String(value))
      }
      // Without update(), ProseMirror rebuilds when table attrs change.
      return { dom, contentDOM:dom.createTBody() }
    }
  },
})

// HTML align="center" also centers a block logo in a table cell. Converting it to
// CSS text-align alone only centers inline text. Keep the original HTML hint.
const legacyAlign = {
  default:null,
  parseHTML:(cell:HTMLElement)=>/^(left|right|center)$/i.test(cell.getAttribute('align')||'') ? cell.getAttribute('align') : null,
  renderHTML:(attrs:Record<string,unknown>)=>attrs.legacyAlign ? {align:attrs.legacyAlign} : {},
}
const cellAlignment = {
  default:null,
  parseHTML:(cell:HTMLElement)=>/^(left|right|center)$/.test(cell.style.textAlign) ? cell.style.textAlign : null,
  renderHTML:(attrs:Record<string,unknown>)=>['left','right','center'].includes(String(attrs.align)) ? {style:'text-align:'+attrs.align} : {},
}
export const MailTableCell=TableCell.extend({
  addAttributes(){return {...this.parent?.(),legacyAlign,align:cellAlignment}},
})
export const MailTableHeader=TableHeader.extend({
  addAttributes(){return {...this.parent?.(),legacyAlign,align:cellAlignment}},
})
