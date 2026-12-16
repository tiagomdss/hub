export const mailPreferenceDefaults={visualReading:true,plainReading:false,organizedReading:true,compact:false,snippets:true,animations:true,grouped:false,hideRead:false,remoteImages:true,windowedMail:false,autoRefresh:true,notifications:false}
export type MailPreferences=typeof mailPreferenceDefaults
export function validateMailPreferences(input:unknown):MailPreferences{
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Preferências inválidas')
  const result={...mailPreferenceDefaults},value=input as Record<string,unknown>
  for(const key of Object.keys(result) as (keyof MailPreferences)[]){
    // Existing per-account database rows and browser caches predate hideRead.
    if(key==='hideRead'&&!Object.hasOwn(value,key))continue
    if(typeof value[key]!=='boolean')throw new Error('Preferência inválida')
    result[key]=value[key] as boolean
  }
  if(Object.keys(value).some(key=>!Object.hasOwn(result,key)))throw new Error('Preferência desconhecida')
  return result
}
