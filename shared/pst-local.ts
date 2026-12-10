export type PstFolder = {id:number;name:string;count:number}
export type PstRow = {index:number;subject:string;from:string;to:string;date:string}
export type PstDetail = PstRow & {body:string;html:string;cc:string;attachments:{index:number;name:string;size:number;downloadable:boolean}[]}
export function validatePst(name:string,signature:Uint8Array){
  if(!/\.pst$/i.test(name))throw new Error('Escolha um arquivo .pst.')
  if(signature.length<4||signature[0]!==0x21||signature[1]!==0x42||signature[2]!==0x44||signature[3]!==0x4e)throw new Error('Este arquivo nao tem uma assinatura PST valida.')
}
export function pstDownloadName(value:string){return value.split(/[\\/]/).pop()?.replace(/[\x00-\x1f<>:"|?*]/g,'_').slice(0,180)||'anexo'}
