import {displayPersonName} from '../../shared/person-name.ts'
const scalar=(value:any)=>String(Array.isArray(value)?value[0]??'':value??'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,300)
export function directoryPageObjects(page:any):any[]{const objects=page?._embedded?.['udm:object'];if(Array.isArray(objects))return objects;if(page?.results===0&&page?._embedded&&Object.keys(page._embedded).length===0)return [];throw new Error('Coleção UDM inválida')}
export function directoryContact(object:any){
  const uuid=scalar(object?.uuid).toLowerCase(),p=object?.properties
  if(object?.objectType!=='users/user'||!p||!(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/).test(uuid))return null
  const disabled=p.disabled===true||['all','1','true'].includes(String(p.disabled).toLowerCase())
  if(disabled)return null
  const emails=[p.mailPrimaryAddress,...(Array.isArray(p['e-mail'])?p['e-mail']:[p['e-mail']])].map(scalar)
  const email=emails.find(value=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value))||''
  if(!email)return null
  const name=scalar(p.displayName)||[scalar(p.firstname),scalar(p.lastname)].filter(Boolean).join(' ')||scalar(p.username)
  return {id:'udm:'+uuid,directoryId:uuid,uid:scalar(p.username),name:displayPersonName(name),email:email.toLowerCase(),phone:scalar(p.phone)||scalar(p.mobileTelephoneNumber),company:scalar(p.organisation)||scalar(p.organization),department:scalar(p.departmentNumber),title:scalar(p.title),readOnly:true,version:'',source:'udm' as const}
}
export function checkedDirectoryUrl(base:URL,link:string){
  const url=new URL(link,base),prefix=base.pathname.replace(/\/?$/,'/')+'users/user/'
  if(url.origin!==base.origin||!url.pathname.startsWith(prefix)||url.username||url.password||url.hash)throw new Error('Link fora do diretório autorizado')
  return url
}
