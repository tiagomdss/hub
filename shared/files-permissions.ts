export const fileRoles={read:'Leitura',write:'Leitura e escrita',manage:'Gerenciar acesso'} as const
export type FileRole=keyof typeof fileRoles
export type FileGrant={path:string;principal:string;role:FileRole}
export function roleLevel(role:FileRole|undefined){return role==='manage'?3:role==='write'?2:role==='read'?1:0}
export function permissionAncestors(path:string){const parts=path.split('/').filter(Boolean);return ['',...parts.map((_,i)=>parts.slice(0,i+1).join('/'))]}
export function effectiveFileRole(grants:FileGrant[],principal:string,path:string){
  const ancestors=permissionAncestors(path).map(value=>value.toLowerCase())
  return grants.filter(grant=>grant.principal===principal&&ancestors.includes(grant.path.toLowerCase())).sort((a,b)=>b.path.length-a.path.length)[0]?.role
}
export function mayDelegate(actor:FileRole|undefined,next:FileRole){return actor==='manage'&&roleLevel(next)<=roleLevel(actor)}
