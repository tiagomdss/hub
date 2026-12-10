export function readHubModules(value:{chat?:unknown;calls?:unknown;files?:unknown;pst?:unknown}|undefined){
  const enabled=(flag:unknown)=>flag===true||flag==='true'
  const chat=enabled(value?.chat)
  return {mail:true,calendar:true,contacts:true,chat,calls:chat&&enabled(value?.calls),files:enabled(value?.files),pst:enabled(value?.pst)}
}
export function moduleForApi(path:string):'chat'|'calls'|'files'|null{
  let normalized:string
  try{normalized=decodeURIComponent(path.split('?')[0]||'').toLowerCase().replace(/\/+$/,'')}catch{return null}
  if(/^\/api\/(?:files|office-local)(?:\/|$)/.test(normalized))return 'files'
  if(!/^\/api\/chat(?:\/|$)/.test(normalized))return null
  return /^\/api\/chat\/(?:call|calls|ring)(?:\/|$)/.test(normalized)?'calls':'chat'
}
