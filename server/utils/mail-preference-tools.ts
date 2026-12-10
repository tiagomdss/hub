import {createHash} from 'node:crypto'
export const vacationKeys=['zimbraPrefOutOfOfficeReplyEnabled','zimbraPrefOutOfOfficeReply','zimbraPrefOutOfOfficeFromDate','zimbraPrefOutOfOfficeUntilDate'] as const
export function versionOf(value:unknown):string{
  function sorted(item:any):any{return Array.isArray(item)?item.map(sorted):item&&typeof item==='object'?Object.fromEntries(Object.keys(item).sort().map(key=>[key,sorted(item[key])])):item}
  return createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex')
}
export function vacationSettings(response:any){
  const rawPrefs=response.pref||response.prefs?.pref
  const items=Array.isArray(rawPrefs)?rawPrefs:rawPrefs?[rawPrefs]:[]
  const value=(key:string)=>String(items.find((item:any)=>item.name===key)?._content||'')
  const date=(key:string)=>{const raw=value(key),match=raw.match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/);return match?`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}Z`:''}
  const settings={enabled:value(vacationKeys[0])==='TRUE',message:value(vacationKeys[1]),start:date(vacationKeys[2]),end:date(vacationKeys[3])}
  return {...settings,version:versionOf(settings)}
}
export function vacationPayload(body:any){
  if(body?.confirmed!==true||typeof body.enabled!=='boolean'||typeof body.message!=='string'||body.message.length>10000||/[\x00]/.test(body.message)||typeof body.version!=='string'||!/^[a-f\d]{64}$/.test(body.version))throw new Error('Configuração de férias inválida')
  if(body.enabled&&!body.message.trim())throw new Error('Escreva a resposta automática')
  const date=(value:unknown)=>{if(value==='')return '';if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)||!Number.isFinite(Date.parse(value)))throw new Error('Data inválida');const iso=new Date(value).toISOString();if(iso.slice(0,19)!==value.slice(0,19))throw new Error('Data inválida');return iso.replace(/[-:]/g,'').replace('T','').replace(/\.\d{3}Z$/,'Z')}
  if(body.enabled&&(!body.start||!body.end))throw new Error('Escolha início e fim para limitar a resposta automática')
  const start=date(body.start),end=date(body.end)
  if(body.enabled&&Date.parse(body.end)<=Date.parse(body.start))throw new Error('O fim deve ser posterior ao início')
  return [{name:vacationKeys[0],_content:body.enabled?'TRUE':'FALSE'},{name:vacationKeys[1],_content:body.message},{name:vacationKeys[2],_content:start},{name:vacationKeys[3],_content:end}]
}
export function buildMailRule(body:any,folderPath:string){
  if(typeof body.name!=='string'||!body.name.trim()||body.name.length>80||/[\x00-\x1f]/.test(body.name)||!['from','to','subject'].includes(body.field)||typeof body.value!=='string'||!body.value.trim()||body.value.length>200||/[\r\n\0]/.test(body.value))throw new Error('Nome ou condição do filtro inválidos')
  if(!folderPath.startsWith('/')||folderPath.length>1000||/[\r\n\0]/.test(folderPath))throw new Error('Pasta do filtro inválida')
  return {name:`Hub · ${body.name.trim()}`,active:true,filterTests:{condition:'allof',headerTest:[{index:0,header:body.field==='from'?'From':body.field==='to'?'To':'Subject',stringComparison:'contains',value:body.value.trim(),caseSensitive:false}]},filterActions:{actionFileInto:[{index:0,folderPath,copy:false}],actionStop:[{index:1}]}}
}
