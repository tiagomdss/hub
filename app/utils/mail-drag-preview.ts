type Preview = {subject:string;count:number;grouped:boolean}

export function mailDragPreview(document:Document,transfer:Pick<DataTransfer,'setDragImage'>,item:Preview):()=>void {
  const card=document.createElement('div')
  card.className='mail-drag-preview'
  card.setAttribute('aria-hidden','true')
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
  icon.setAttribute('viewBox','0 0 24 24')
  const path=document.createElementNS(icon.namespaceURI,'path')
  path.setAttribute('d','M3 5h18v14H3z M3 6l9 7 9-7')
  icon.append(path)
  const content=document.createElement('div')
  const title=document.createElement('strong')
  title.textContent=item.count>1?`${item.count} e-mails selecionados`:item.subject||'(Sem assunto)'
  const hint=document.createElement('span')
  hint.textContent=item.grouped?'Mover conversa desta pasta': 'Solte em uma pasta para mover'
  content.append(title,hint);card.append(icon,content)
  // Native drag snapshots need a painted element; keep it in the viewport until
  // the browser has captured it, then remove it without moving the source row.
  document.body.append(card)
  let timer:ReturnType<typeof setTimeout>|undefined
  const cleanup=()=>{clearTimeout(timer);card.remove()}
  try{transfer.setDragImage(card,24,24);timer=setTimeout(cleanup,0)}catch{cleanup()}
  return cleanup
}
