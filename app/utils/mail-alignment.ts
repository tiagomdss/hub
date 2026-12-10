export function centerMailLayout(doc:Document){
  for(const table of doc.querySelectorAll<HTMLTableElement>('table')){
    // Center the message canvas, not nested tables, signatures or its text.
    if(table.parentElement?.closest('table'))continue
    const align=table.getAttribute('align')?.toLowerCase()
    if(align==='left'||align==='right'||table.style.marginLeft||table.style.marginRight||table.style.margin)continue
    const width=table.style.width||table.getAttribute('width')||table.style.maxWidth
    if(!width||!/^\d+(?:px)?$/.test(width)||Number.parseInt(width)<300)continue
    table.style.marginLeft='auto';table.style.marginRight='auto'
  }
}
