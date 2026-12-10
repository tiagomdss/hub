import {createError} from 'h3'

const address=(value:unknown)=>typeof value==='string'&&value.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)
export function passwordLoginInput(body:unknown){
  const input=body as {email?:unknown;password?:unknown}|null
  const email=typeof input?.email==='string'?input.email.trim():''
  if(!address(email)||typeof input?.password!=='string'||!input.password||input.password.length>1024)throw createError({statusCode:400,statusMessage:'Informe e-mail e senha validos'})
  return {email,password:input.password}
}
export async function passwordMailboxLogin(input:ReturnType<typeof passwordLoginInput>,request:(operation:'AuthRequest'|'GetInfoRequest',payload:Record<string,unknown>,token?:string)=>Promise<any>){
  const auth=await request('AuthRequest',{account:{by:'name',_content:input.email},password:input.password})
  const token=auth.authToken?.[0]?._content||auth.authToken?._content
  if(typeof token!=='string'||!token)throw createError({statusCode:502,statusMessage:'Autenticacao sem sessao valida'})
  // Use the authenticated mailbox identity, not a typed alias, for preferences and access checks.
  const account=await request('GetInfoRequest',{},token)
  if(!address(account.name))throw createError({statusCode:502,statusMessage:'Nao foi possivel confirmar a identidade da caixa postal'})
  return {email:String(account.name).toLowerCase(),token,lifetime:Number(auth.lifetime)}
}
