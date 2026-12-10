// ModifyPrefs has a special JSON encoding, different from its XML pref list.
export function preferencesJson(payload:Record<string,unknown>){
  if(!Array.isArray(payload.pref))return payload
  const attrs:Record<string,string|string[]>={}
  for(const item of payload.pref){
    if(typeof item?.name!=='string'||typeof item?._content!=='string')throw new Error('Invalid preference payload')
    const previous=attrs[item.name]
    attrs[item.name]=previous===undefined?item._content:Array.isArray(previous)?[...previous,item._content]:[previous,item._content]
  }
  return {_attrs:attrs}
}
export function preferenceValue(response:any,name:string):string{
  for(const attrs of [response?._attrs,response?.prefs?._attrs,response?.pref?._attrs]){
    if(attrs&&Object.hasOwn(attrs,name)){const value=attrs[name];return Array.isArray(value)?value.join(','):String(value??'')}
  }
  const raw=response?.pref||response?.prefs?.pref,items=Array.isArray(raw)?raw:raw?[raw]:[]
  return String(items.find((item:any)=>item.name===name)?._content??'')
}
