export function mailQuota(value:any){
  const scalar=(input:any)=>input&&typeof input==='object'?input._content:input
  const number=(input:any)=>{const raw=scalar(input);if(raw===undefined||raw===null||raw==='')return null;const result=Number(raw);return Number.isSafeInteger(result)&&result>=0?result:null}
  const attrs=value?.attrs?.attr
  const list=Array.isArray(attrs)?attrs:attrs?[attrs]:[]
  const used=number(value?.used),limit=number(value?.attrs?._attrs?.zimbraMailQuota??list.find((item:any)=>item.name==='zimbraMailQuota'))
  return {used,limit,unlimited:limit===0,percent:used!==null&&limit!==null&&limit>0?Math.min(100,Math.round(used/limit*100)):null}
}
