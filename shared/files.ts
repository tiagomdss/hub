export const filesTestAccount='tiago.martins@ntl.com.br'
export const filesTestShare='beta-arquivos-teste'
export type StorageEntry={name:string;path:string;kind:'folder'|'file';size:number;modified:string}
export type FileAction='list'|'download_requested'|'create_folder'|'create_file'|'upload'|'edit'|'trash'|'restore'|'restore_version'|'purge'|'expire'|'move'|'rename'|'permission'|'comment'|'favorite'
export type FileAuditEntry={id:string;actor:string;action:FileAction;path:string;result:'allowed'|'denied'|'failed';created:string}
export const fileActionLabels:Record<FileAction,string>={list:'Consulta à pasta',download_requested:'Solicitação de download',create_folder:'Pasta criada',create_file:'Arquivo criado',upload:'Upload',edit:'Arquivo editado',trash:'Movido para a lixeira',restore:'Restaurado da lixeira',restore_version:'Versão restaurada',purge:'Exclusão definitiva',expire:'Exclusão por retenção de 30 dias',move:'Arquivo movido',rename:'Nome alterado',permission:'Permissão alterada',comment:'Comentário adicionado',favorite:'Favorito atualizado'}
export function editableFile(path:string){return /\.(txt|md|csv|json|log|ya?ml|ini|xml)$/i.test(path)}
export function officeFile(path:string){return /\.(docx|xlsx|pptx)$/i.test(path)}
export function fileRelativePath(value:unknown):string{
  if(value===undefined||value==='')return ''
  if(typeof value!=='string'||value.length>1024||/[\\\x00-\x1f\x7f:<>"|*?]/.test(value))throw new Error('Caminho inválido')
  const parts=value.split('/')
  if(parts.some(part=>!part||part==='.'||part==='..'||part.toLowerCase().startsWith('.beta-')||part.toLowerCase()==='.zfs'||part.length>255||/[. ]$/.test(part)||/^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part)))throw new Error('Caminho inválido')
  return parts.join('/')
}
export const filesRetentionDays=30
export function fileAdministrator(email:string){return ['tiago.martins@ntl.com.br','wagner.calazans@ntl.com.br'].includes(email.toLowerCase())}
export function fileAccountAllowed(email:string){return fileAdministrator(email)}
export function trashExpires(created:string){return new Date(Date.parse(created)+filesRetentionDays*86400000).toISOString()}
