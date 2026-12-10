export const localOfficeEngines=['onlyoffice','collabora'] as const
export function localOfficeDocument(value:unknown){return typeof value==='string'&&/^[a-zA-Z0-9_-]+\.(docx|xlsx|pptx)$/.test(value)}
export function localOfficeAddress(hostname:string,publicOrigin:string){return !publicOrigin&&['127.0.0.1','localhost','[::1]'].includes(hostname)}
