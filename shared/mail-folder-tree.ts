type Folder={id:string;name:string;ancestors:string[]}
export function mailFolderGroups<T extends Folder>(folders:T[],collapsed:string[],favorites:string[],search:string,sort:boolean){
  const system=new Set(['2','3','4','5','6','14'])
  const byId=new Map(folders.map(folder=>[folder.id,folder]))
  const query=search.trim().toLocaleLowerCase('pt-BR')
  const matches=(folder:T)=>folder.name.toLocaleLowerCase('pt-BR').includes(query)
  const visible=(folder:T)=>query
    ? matches(folder)||folders.some(child=>child.ancestors.includes(folder.id)&&matches(child))
    : !folder.ancestors.some(id=>collapsed.includes(id))
  function branch(folder:T,seen=new Set<string>()):T[]{
    if(seen.has(folder.id))return []
    const visited=new Set(seen).add(folder.id)
    const children=folders.filter(child=>child.ancestors.at(-1)===folder.id)
    if(sort)children.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
    return [folder,...children.flatMap(child=>branch(child,visited))]
  }
  const roots=folders.filter(folder=>!system.has(folder.id)&&!byId.has(folder.ancestors.at(-1)||''))
  if(sort)roots.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
  const systems=(ids:string[])=>ids.flatMap(id=>byId.has(id)?branch(byId.get(id)!):[]).filter(visible)
  return [
    {key:'main',label:'Correio',items:systems(['2','5'])},
    {key:'favorites',label:'Favoritas',items:favorites.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]).filter(folder=>!folder.ancestors.includes('3')).filter(matches)},
    {key:'personal',label:'Minhas pastas',items:roots.flatMap(folder=>branch(folder)).filter(visible)},
    {key:'system',label:'Outras pastas',items:systems(['6','4','3'])},
  ]
}
