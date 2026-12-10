import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import {corporateDirectoryAllowed} from '../../shared/directory-access.ts'

export const ssoIssuer='https://sso.ntl.com.br/realms/ucs'
export function ssoSettings(raw:{enabled?:unknown;issuer?:string;origin?:string;clientId?:string;clientSecret?:string;mailKeys?:unknown}){
  if(raw.enabled!==true&&raw.enabled!=='true')throw Error('SSO disabled')
  if(raw.issuer!==ssoIssuer||!raw.clientId||!raw.clientSecret)throw Error('SSO configuration invalid')
  const origin=new URL(raw.origin||'')
  if(origin.origin!==raw.origin||origin.username||origin.password||origin.protocol!=='https:'&&!['http://127.0.0.1:8772','http://localhost:8772'].includes(origin.origin))throw Error('SSO origin invalid')
  const keys=(typeof raw.mailKeys==='string'?JSON.parse(raw.mailKeys||'{}'):raw.mailKeys) as Record<string,unknown>
  if(!keys||Array.isArray(keys)||typeof keys!=='object'||!Object.keys(keys).length||Object.entries(keys).some(([domain,key])=>!corporateDirectoryAllowed('sso@'+domain)||typeof key!=='string'||!/^[a-f0-9]{64}$/i.test(key)))throw Error('SSO mailbox configuration invalid')
  return {issuer:ssoIssuer,origin:origin.origin,clientId:raw.clientId,clientSecret:raw.clientSecret,keys:keys as Record<string,string>,callback:new URL('/api/auth/callback',origin).href}
}
export function ssoMailbox(claims:{sub?:unknown;preferred_username?:unknown;email?:unknown},people:{uid:string;email:string}[],domains:string[]){
  if(typeof claims.sub!=='string'||!claims.sub||typeof claims.preferred_username!=='string'||claims.preferred_username.length>254)throw Error('SSO identity invalid')
  const login=claims.preferred_username.trim().toLowerCase()
  const matches=people.filter(person=>person.uid.toLowerCase()===login||person.email.toLowerCase()===login)
  if(matches.length!==1)throw Error('SSO directory identity ambiguous')
  const email=matches[0]!.email.toLowerCase()
  if(!/^[^\s@<>|]+@[^\s@<>|]+$/.test(email)||!domains.includes(email.split('@')[1]!))throw Error('SSO mailbox outside scope')
  if(claims.email!==undefined&&(typeof claims.email!=='string'||claims.email.toLowerCase()!==email))throw Error('SSO email mismatch')
  return email
}
export function mailboxPreauth(email:string,key:string,now=Date.now()){
  if(!/^[a-f0-9]{64}$/i.test(key)||!/^[^\s@<>|]+@[^\s@<>|]+$/.test(email))throw Error('Invalid preauth input')
  const timestamp=Math.floor(now),expires=timestamp+3_600_000
  // Carbonio uses the textual zimbraPreAuthKey as the HMAC key, not decoded bytes.
  return {timestamp,expires,_content:createHmac('sha1',key).update(`${email}|name|${expires}|${timestamp}`).digest('hex')}
}
const digest=(value:string)=>createHash('sha256').update(value).digest()
export function createSsoTransactions(now=()=>Date.now()){
  const transactions=new Map<string,{binding:Buffer;verifier:string;nonce:string;until:number}>()
  function prune(){for(const [state,value] of transactions)if(value.until<=now())transactions.delete(state)}
  return {
    issue(binding:string,verifier:string,nonce:string){
      prune()
      const hashed=digest(binding)
      for(const [state,value] of transactions)if(timingSafeEqual(value.binding,hashed))transactions.delete(state)
      if(transactions.size>=500)throw Error('SSO temporarily busy')
      const state=randomBytes(32).toString('hex')
      transactions.set(state,{binding:hashed,verifier,nonce,until:now()+300_000})
      return state
    },
    take(state:unknown,binding:unknown){
      prune()
      if(typeof state!=='string'||!/^[a-f0-9]{64}$/.test(state)||typeof binding!=='string'||!/^[a-f0-9]{64}$/.test(binding))throw Error('SSO transaction invalid')
      const transaction=transactions.get(state)
      if(!transaction||!timingSafeEqual(transaction.binding,digest(binding)))throw Error('SSO transaction expired')
      transactions.delete(state)
      return transaction
    }
  }
}
