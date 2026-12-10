export function directoryProfile(profile:ReturnType<typeof hubProfile>,email:string,contacts:{email:string;name:string;directoryId:string}[],avatarsEnabled:boolean){
  const matches=contacts.filter(contact=>contact.email.trim().toLowerCase()===email.trim().toLowerCase())
  const contact=matches.length===1?matches[0]:undefined
  if(!contact)return profile
  return {...profile,name:contact.name||profile.name,photo:avatarsEnabled?'/api/directory/avatar/'+encodeURIComponent(contact.directoryId):profile.photo,fallbackPhoto:profile.photo,photoSource:avatarsEnabled?'directory':profile.photoSource}
}

export function hubProfile(value:any,email:string){
  const attrs=value?.attrs?._attrs||{}
  const nodes=Array.isArray(value?.attrs?.attr)?value.attrs.attr:value?.attrs?.attr?[value.attrs.attr]:[]
  const get=(name:string)=>String(attrs[name]??nodes.find((item:any)=>item.name===name)?._content??'').trim()
  const fallback=(email.split('@')[0]||'Minha conta').split(/[._\s-]+/).filter(Boolean).map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ')
  const name=(get('displayName')||[get('givenName'),get('sn')].filter(Boolean).join(' ')||fallback).slice(0,160)
  let photo:string|null=null
  const raw=get('jpegPhoto')
  if(raw&&raw.length<=700000&&/^[A-Za-z0-9+/=]+$/.test(raw)){
    const data=Buffer.from(raw,'base64')
    const type=data[0]===255&&data[1]===216&&data[2]===255?'image/jpeg':data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'image/png':null
    if(type)photo=`data:${type};base64,${data.toString('base64')}`
  }
  return {name,photo,photoSource:photo?'account':'initials'}
}
