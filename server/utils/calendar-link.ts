import sanitizeHtml from 'sanitize-html'
const scalar=(value:any):string=>Array.isArray(value)?scalar(value[0]):typeof value==='string'?value:String(value?._content||'')
export function calendarMeetingLink(comp:any){
  const candidates:string[]=[scalar(comp.url)]
  const text=scalar(comp.desc),html=scalar(comp.descHtml)
  sanitizeHtml(html,{allowedTags:['a'],allowedAttributes:{a:['href']},transformTags:{a:(_tag,attrs)=>{if(attrs.href)candidates.push(attrs.href);return {tagName:'a',attribs:{}}}}})
  for(const source of [text,scalar(comp.loc),...((Array.isArray(comp.xprop)?comp.xprop:comp.xprop?[comp.xprop]:[]).filter((item:any)=>/meeting|conference|online/i.test(String(item.name||''))).map((item:any)=>String(item.value||'')))])candidates.push(...source.match(/https:\/\/[^\s<>"']+/gi)||[])
  const safe=candidates.map(value=>{try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url:null}catch{return null}}).filter((url):url is URL=>!!url)
  const known=safe.find(url=>['teams.microsoft.com','teams.live.com','meet.google.com','zoom.us'].some(host=>url.hostname===host||url.hostname.endsWith('.'+host)))
  return (known||safe.find(url=>url.href===scalar(comp.url)))?.href||''
}
export function calendarDescription(comp:any){
  if(scalar(comp.desc).trim())return scalar(comp.desc)
  return sanitizeHtml(scalar(comp.descHtml).replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(p|div|li)>/gi,'\n'),{allowedTags:[],allowedAttributes:{}}).replace(/&nbsp;/g,' ').trim()
}
