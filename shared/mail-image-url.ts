// Browser-loaded images only. This does not authorize server-side URL fetching.
export function publicImageUrl(value:string):string|null {
  try {
    const url=new URL(value)
    const host=url.hostname.toLowerCase().replace(/\.$/,'')
    if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443')return null
    if(!host.includes('.')||host.includes(':')||host.startsWith('[')||/(^|\.)(localhost|local|internal|lan|home|test|invalid)$/.test(host))return null
    if(/^\d+\.\d+\.\d+\.\d+$/.test(host)){
      const [a=0,b=0]=host.split('.').map(Number)
      if(a===0||a===10||a===127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===100&&b>=64&&b<=127||a>=224||a===198&&(b===18||b===19))return null
    }
    return url.href
  }catch{return null}
}
