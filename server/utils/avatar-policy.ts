export function corporateAvatarUrl(template:string,contact:{uid:string;email:string;directoryId:string}){
  if(!template||!/{(?:uid|email|id)}/.test(template))throw new Error('Avatar path not configured')
  let path=template
  for(const [key,value] of Object.entries({uid:contact.uid,email:contact.email,id:contact.directoryId}))path=path.replaceAll('{'+key+'}',encodeURIComponent(value))
  const url=new URL(path)
  if(url.protocol!=='https:'||url.hostname!=='avatar.ntl.com.br'||url.port&&url.port!=='443'||url.username||url.password||url.hash||/[{}]/.test(url.href))throw new Error('Untrusted avatar URL')
  return url
}
export function avatarImageType(data:Buffer){
  if(data.length<12)return null
  if(data[0]===255&&data[1]===216&&data[2]===255)return 'image/jpeg'
  if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png'
  if(data.subarray(0,4).toString()==='RIFF'&&data.subarray(8,12).toString()==='WEBP')return 'image/webp'
  return null
}
