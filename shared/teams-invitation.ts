export function teamsInvitation(text:string){
  const normalized=text.replace(/\r\n?/g,'\n')
  if(!/reuni[aã]o (?:do )?microsoft teams/i.test(normalized))return null
  const urls=normalized.match(/https:\/\/[^\s<>]+/g)||[]
  const join=urls.find(value=>{try{const url=new URL(value);return url.hostname==='teams.microsoft.com'&&!url.username&&!url.password&&(/^\/meet\//.test(url.pathname)||/^\/l\/meetup-join\//.test(url.pathname))}catch{return false}})
  if(!join)return null
  const id=/^\s*ID da Reuni[aã]o:\s*([^\n<]+)/im.exec(normalized)?.[1]?.trim()||''
  const passcode=/^\s*Senha:\s*([^\n<]+)/im.exec(normalized)?.[1]?.trim()||''
  const marker=normalized.search(/reuni[aã]o (?:do )?microsoft teams/i)
  const intro=normalized.slice(0,marker).replace(/[_\s]+$/,'').trim()
  return {join,id,passcode,intro}
}
