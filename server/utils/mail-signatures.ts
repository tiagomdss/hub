import sanitizeHtml from 'sanitize-html'
import {createHash} from 'node:crypto'
import {outgoingHtml} from './mail-rich.ts'
import { list, type SoapNode } from './mail-model.ts'
export const signaturePrefs = ['zimbraPrefDefaultSignatureId','zimbraPrefForwardReplySignatureId'] as const
export function signatures(response: SoapNode) {
  return list<SoapNode>(response.signature).map(item => {
    const content = list<SoapNode>(item.content)
    const plain = content.find(c=>c.type==='text/plain')
    const html = content.find(c=>c.type==='text/html')
    const text = plain ? String(plain._content || '') : sanitizeHtml(String(html?._content || '').replace(/<br\s*\/?\s*>|<\/p>|<\/div>/gi,'\n'),{allowedTags:[],allowedAttributes:{}})
    const formatted=outgoingHtml(String(html?._content||''))
    return { id:String(item.id), name:String(item.name||'Assinatura'), text,html:formatted, version:createHash('sha256').update(JSON.stringify([item.name,text,formatted])).digest('hex'),hasHtml:!!html }
  })
}
export function signatureDefaults(response: SoapNode) {
  const prefs = list<SoapNode>(response.pref || response.prefs?.pref)
  const value = (name:string) => String(response._attrs?.[name]??response.prefs?._attrs?.[name]??prefs.find(p=>p.name===name)?._content??'')
  return { newMessages:value(signaturePrefs[0]), replies:value(signaturePrefs[1]) }
}
export function validateSignature(body: any) {
  if(!body||!['content','defaults','delete'].includes(body.action)||body.confirmed!==true)throw new Error('Operacao invalida')
  const validId=(id:unknown)=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id)
  const validVersion=(v:unknown)=>typeof v==='string'&&/^[a-f\d]{64}$/.test(v)
  const validPrefs=(p:any)=>!!p&&['newMessages','replies'].every(k=>p[k]===''||validId(p[k]))
  if(body.action==='delete'||body.action==='defaults'){
    if(!validPrefs(body.previousDefaults))throw new Error('Atualize os padrões de assinatura antes de continuar')
  }
  if(body.action==='delete'){
    if(!validId(body.id)||!validVersion(body.previousVersion))throw new Error('Atualize a assinatura antes de excluir')
  }else if(body.action==='content'){
    if(!validId(body.requestId)|| (body.id&&!validId(body.id)))throw new Error('Identificador invalido')
    if(typeof body.name!=='string'||!body.name.trim()||body.name.length>100||/[\x00-\x1f]/.test(body.name))throw new Error('Nome da assinatura invalido')
    if(typeof body.text!=='string'||body.text.length>10000||body.text.includes('\0'))throw new Error('Limite da assinatura: 10 mil caracteres')
    if(body.html!==undefined&&(typeof body.html!=='string'||body.html.length>300000))throw new Error('Assinatura HTML muito grande')
    if(body.id&&!validVersion(body.previousVersion))throw new Error('Atualize a assinatura antes de salvar')
  }else{
    if(!['newMessages','replies'].every(key=>body[key]===''||validId(body[key])))throw new Error('Preferencia invalida')
  }
  return body
}
