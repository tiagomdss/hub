export function contactSuggestions(matches:unknown){
  const list=Array.isArray(matches)?matches:matches?[matches]:[]
  const seen=new Set<string>()
  return list.flatMap((item:any)=>{
    const raw=typeof item?.email==='string'?item.email:''
    const email=(raw.match(/<([^<>]+)>/)?.[1]||raw).trim().toLowerCase()
    if(!/^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d](?:[a-z\d.-]*[a-z\d])?\.[a-z]{2,}$/i.test(email)||seen.has(email)||email.length>254)return []
    seen.add(email)
    const name=String(item.full||item.display||raw.replace(/<[^>]+>/,'').replace(/^"|"$/g,'')||email).replace(/[\r\n]/g,' ').slice(0,160)
    return [{name,email}]
  }).slice(0,8)
}
