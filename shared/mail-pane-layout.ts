export type MailPaneWidths={folders:number;messages:number}
export type MailPane='folders'|'messages'
export function mailPaneLimits(width:number,folders:number,pane:MailPane){
  const available=Math.max(580,Number.isFinite(width)?width:580)
  return pane==='folders'?{min:160,max:Math.min(440,available-420)}:{min:200,max:Math.min(800,available-folders-220)}
}
export function fitMailPanes(width:number,value:MailPaneWidths):MailPaneWidths{
  const bounded=(n:number,min:number,max:number,fallback:number)=>Math.round(Math.min(max,Math.max(min,Number.isFinite(n)?n:fallback)))
  const folderLimits=mailPaneLimits(width,160,'folders')
  const folders=bounded(value.folders,folderLimits.min,folderLimits.max,254)
  const messageLimits=mailPaneLimits(width,folders,'messages')
  return {folders,messages:bounded(value.messages,messageLimits.min,messageLimits.max,370)}
}
export function readMailPaneWidths(raw:string|null):MailPaneWidths|null{
  try{
    const data=JSON.parse(raw||'null')
    if(!data||typeof data.folders!=='number'||typeof data.messages!=='number'||!Number.isFinite(data.folders)||!Number.isFinite(data.messages))return null
    return {folders:data.folders,messages:data.messages}
  }catch{return null}
}
