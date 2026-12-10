type LibraryItem={name:string;owner:string;origin?:string;kind?:string;source:string;favorite:boolean;shared:boolean;deletedAt?:string;modified:string}
export function visibleLibraryItems<T extends LibraryItem>(items:T[],view:string,account:string,query='',insideFolder=false){
  const result=items.filter(item=>{
    if(view==='trash')return !!item.deletedAt
    if(item.deletedAt)return false
    if(view==='company')return item.origin==='smb'
    if(view==='personal')return item.owner===account&&item.origin!=='smb'
    if(view==='favorites'&&!insideFolder)return item.favorite
    if(view==='received')return item.owner!==account
    if(view==='shared')return item.owner===account&&item.shared
    if(view==='chat')return item.source==='chat'
    return true
  }).filter(item=>item.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))
  return view==='recent'?result.sort((a,b)=>b.modified.localeCompare(a.modified)):result.sort((a,b)=>Number(b.kind==='folder')-Number(a.kind==='folder')||a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
}
