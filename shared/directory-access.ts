export const DIRECTORY_ACCOUNT_DOMAINS='ntl.com.br,neeo.com.br,ativaar.com.br'
export function corporateDirectoryAllowed(email:unknown,configured:unknown=DIRECTORY_ACCOUNT_DOMAINS){
  if(typeof email!=='string'||! /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))return false
  const domain=email.toLowerCase().split('@')[1]
  const domains=typeof configured==='string'?configured.split(',').map(value=>value.trim().toLowerCase()).filter(Boolean):[]
  return !!domain&&domains.includes(domain)
}
