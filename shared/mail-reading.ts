export function readingSections(text:string){
  const lines=text.replace(/\r\n?/g,'\n').split('\n')
  const quoteIndex=lines.findIndex(line=>/^\s*>/.test(line))
  const current=quoteIndex<0?lines:lines.slice(0,quoteIndex)
  const signatureIndex=current.findIndex(line=>/^-- ?$/.test(line))
  return {body:(signatureIndex<0?current:current.slice(0,signatureIndex)).join('\n').trim(),signature:signatureIndex<0?'':current.slice(signatureIndex+1).join('\n').trim(),quote:quoteIndex<0?'':lines.slice(quoteIndex).join('\n')}
}
export function readingTokens(text:string){
  const result:{text:string;href?:string}[]=[]
  const pattern=/https?:\/\/[^\s<>]+|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
  let offset=0
  for(const match of text.matchAll(pattern)){
    const index=match.index!,value=match[0].replace(/[.,;!?)]+$/,'')
    if(index>offset)result.push({text:text.slice(offset,index)})
    let href:string|undefined
    try{const url=new URL(value.includes('://')?value:'mailto:'+value);if(['https:','http:','mailto:'].includes(url.protocol)&&!url.username&&!url.password)href=url.href}catch{}
    result.push({text:value,...(href?{href}:{})});offset=index+value.length
  }
  if(offset<text.length)result.push({text:text.slice(offset)})
  return result
}
export function readingField(paragraph:string){
  const match=/^(Tipo|Título|Início|Fim|Horário|Organizador|Participantes|Repetição|Local|Descrição):[ \t]*(\S[^\n]*)$/i.exec(paragraph.trim())
  return match?{label:match[1]!,value:match[2]!}:null
}
