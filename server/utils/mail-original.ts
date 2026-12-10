import {request} from 'node:https'
import {checkServerIdentity} from 'node:tls'
import {isIP} from 'node:net'
import type {H3Event} from 'h3'
import {simpleParser} from 'mailparser'
import sanitizeHtml from 'sanitize-html'
import {cleanMailHtml} from './mail-html'
import {htmlText,plainText,inlineParts,type SoapNode} from './mail-model'
export function hasMailContent(html:string){return /<img\b/i.test(html)||!!sanitizeHtml(html,{allowedTags:[],allowedAttributes:{}}).replace(/&(?:nbsp|#160);/gi,' ').trim()}
async function originalMime(event:H3Event,id:string,token:string){
  const config=useRuntimeConfig(event)
  const url=new URL('/service/home/~/',config.carbonioUrl)
  if(url.protocol!=='https:'||url.username||url.password||config.carbonioAddress&&!isIP(config.carbonioAddress))throw new Error('Invalid mail route')
  url.searchParams.set('id',id);url.searchParams.set('fmt','raw')
  return await new Promise<Buffer>((resolve,reject)=>{
    const req=request({hostname:config.carbonioAddress||url.hostname,port:url.port||443,servername:url.hostname,checkServerIdentity:(_host,cert)=>checkServerIdentity(url.hostname,cert),path:url.pathname+url.search,method:'GET',agent:false,headers:{Host:url.host,Cookie:`ZM_AUTH_TOKEN=${encodeURIComponent(token)}`}},res=>{
      if(res.statusCode!==200){res.resume();reject(new Error('Original unavailable'));return}
      const chunks:Buffer[]=[];let size=0
      res.on('data',(chunk:Buffer)=>{size+=chunk.length;if(size>8_000_000)req.destroy(new Error('Original too large'));else chunks.push(chunk)})
      res.on('error',reject);res.on('end',()=>resolve(Buffer.concat(chunks)))
    })
    const timer=setTimeout(()=>req.destroy(new Error('Original timeout')),15000)
    req.on('close',()=>clearTimeout(timer));req.on('error',reject);req.end()
  })
}
export async function readableMailBody(event:H3Event,message:SoapNode,id:string,token:string,remote:boolean){
  let text=plainText(message),formatted=cleanMailHtml(htmlText(message),id,inlineParts(message),remote)
  if(hasMailContent(formatted.html))return {text,...formatted}
  try{
    const parsed=await simpleParser(await originalMime(event,id,token),{skipHtmlToText:true,skipTextToHtml:true,skipImageLinks:true,maxHtmlLengthToParse:2_000_000})
    text=parsed.text||text
    if(parsed.html)formatted=cleanMailHtml(parsed.html,id,inlineParts(message),remote)
  }catch{
    // Never replace a missing body with unrelated snippets or expose raw MIME.
    if(!text)return {text:'',html:'',blockedImages:0,bodyWarning:'Não foi possível recuperar o conteúdo completo. Tente abrir a mensagem novamente.'}
  }
  return {text,...formatted,html:hasMailContent(formatted.html)?formatted.html:''}
}
