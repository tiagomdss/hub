import {createHash} from 'node:crypto'
import {isCorporateContact} from '../../shared/contact-policy.ts'
export function personalContact(value:any){
  const attrs=Array.isArray(value?.a)?value.a:value?.a?[value.a]:[]
  const field=(name:string)=>String(value?._attrs?.[name]??attrs.find((a:any)=>a.n===name)?._content??'').slice(0,300)
  if(!/^\d+$/.test(String(value?.id))||String(value?.l)!=='7'||field('type')==='group'||value.type==='group')return null
  return {id:String(value.id),name:field('fullName')||[field('firstName'),field('lastName')].filter(Boolean).join(' ')||field('email'),email:field('email'),phone:field('mobilePhone'),company:field('company'),readOnly:['email','email2','email3'].some(name=>isCorporateContact(field(name))),version:createHash('sha256').update(JSON.stringify(value)).digest('hex')}
}
export function validatePersonalContact(value:any){
  if(!value||value.confirmed!==true)throw new Error('Confirme a gravação do contato')
  const output:Record<string,string>={}
  for(const key of ['name','email','phone','company']){
    if(typeof value[key]!=='string'||value[key].length>200||/[\x00-\x1f\x7f]/.test(value[key]))throw new Error('Dados do contato inválidos')
    output[key]=value[key].trim()
  }
  if(!output.name||! /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,}$/i.test(output.email||''))throw new Error('Informe nome e e-mail válidos')
  if(isCorporateContact(output.email!))throw new Error('Contatos @ntl.com.br são corporativos e só podem ser mantidos no LDAP')
  if(typeof value.requestId!=='string'||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value.requestId))throw new Error('Identificador inválido')
  if(value.id!==undefined&&(typeof value.id!=='string'||!/^\d+$/.test(value.id)||typeof value.version!=='string'||! /^[a-f\d]{64}$/.test(value.version)))throw new Error('Contato inválido')
  return {fields:output,id:value.id as string|undefined,version:value.version as string|undefined,requestId:value.requestId as string}
}
