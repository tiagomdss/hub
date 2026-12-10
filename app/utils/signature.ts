export function insertSignature(body:string,previous:string,next:string,quote='') {
  const block=(text:string)=>text?`\n\n-- \n${text}\n`:''
  let clean=body
  if(previous){const index=clean.indexOf(block(previous));if(index===-1)return {text:body,changed:false};clean=clean.slice(0,index)+clean.slice(index+block(previous).length)}
  const quoteIndex=quote?clean.lastIndexOf(quote):-1
  if(quoteIndex>=0)return {text:clean.slice(0,quoteIndex)+block(next)+clean.slice(quoteIndex),changed:true}
  return {text:clean+block(next),changed:true}
}
