import * as oidc from 'openid-client'
import {randomBytes,createHash} from 'node:crypto'
import {createError,deleteCookie,getCookie,getHeader,getQuery,getRequestURL,setCookie,setHeader,type H3Event} from 'h3'
import {ssoSettings,createSsoTransactions,ssoMailbox,mailboxPreauth} from './sso-policy.ts'
import {soap,connect} from './carbonio'
import {directoryContacts} from './udm-directory'

const transactions=createSsoTransactions(),cookie='ntl_sso_transaction'
let cached:{key:string;promise:Promise<oidc.Configuration>}|undefined
export function ssoConfiguration(event:H3Event){return ssoSettings(useRuntimeConfig(event).sso)}
export function ssoAvailable(event:H3Event){try{ssoConfiguration(event);return true}catch{return false}}
function settings(event:H3Event){
  let config:ReturnType<typeof ssoSettings>
  try{config=ssoConfiguration(event)}catch{throw createError({statusCode:404,statusMessage:'Entrada corporativa indisponivel'})}
  if(getHeader(event,'host')!==new URL(config.origin).host)throw createError({statusCode:403,statusMessage:'Origem SSO invalida'})
  setHeader(event,'Cache-Control','no-store');setHeader(event,'Referrer-Policy','no-referrer')
  return config
}
async function provider(config:ReturnType<typeof ssoSettings>){
  const key=createHash('sha256').update(config.issuer+'|'+config.clientId+'|'+config.clientSecret).digest('hex')
  if(!cached||cached.key!==key){
    const promise=oidc.discovery(new URL(config.issuer),config.clientId,config.clientSecret,undefined,{timeout:10,execute:[oidc.enableNonRepudiationChecks]})
    cached={key,promise}
    promise.catch(()=>{if(cached?.promise===promise)cached=undefined})
  }
  return cached.promise
}
export async function startSso(event:H3Event){
  const config=settings(event),client=await provider(config)
  const verifier=oidc.randomPKCECodeVerifier(),nonce=oidc.randomNonce()
  const previous=getCookie(event,cookie),binding=previous&&/^[a-f0-9]{64}$/.test(previous)?previous:randomBytes(32).toString('hex')
  const state=transactions.issue(binding,verifier,nonce)
  setCookie(event,cookie,binding,{httpOnly:true,secure:config.origin.startsWith('https:'),sameSite:'lax',path:'/api/auth',maxAge:300})
  return oidc.buildAuthorizationUrl(client,{redirect_uri:config.callback,scope:'openid profile email',response_type:'code',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256',state,nonce}).href
}
export async function finishSso(event:H3Event){
  const config=settings(event)
  try{
    const transaction=transactions.take(getQuery(event).state,getCookie(event,cookie))
    const client=await provider(config),current=new URL(config.callback)
    current.search=getRequestURL(event).search
    const tokens=await oidc.authorizationCodeGrant(client,current,{pkceCodeVerifier:transaction.verifier,expectedState:String(getQuery(event).state),expectedNonce:transaction.nonce,idTokenExpected:true})
    const claims=tokens.claims()
    if(!claims)throw Error('No identity')
    const user=await oidc.fetchUserInfo(client,tokens.access_token,claims.sub)
    const email=ssoMailbox(user,await directoryContacts(event,true),Object.keys(config.keys))
    const response=await soap(event,'AuthRequest',{account:{by:'name',_content:email},preauth:mailboxPreauth(email,config.keys[email.split('@')[1]!]!)})
    const token=response.authToken?.[0]?._content||response.authToken?._content
    if(typeof token!=='string'||!token)throw Error('No mailbox session')
    const info=await soap(event,'GetInfoRequest',{},token)
    if(String(info.name||'').toLowerCase()!==email)throw Error('Mailbox identity mismatch')
    connect(event,email,token,Number(response.lifetime))
    return config.origin+'/#correio'
  }catch{
    // Never send provider errors, codes, JWTs or credentials into logs or URLs.
    return config.origin+'/?sso_error=1#correio'
  }finally{deleteCookie(event,cookie,{path:'/api/auth'})}
}
