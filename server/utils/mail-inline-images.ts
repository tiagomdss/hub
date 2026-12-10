import {createHash} from 'node:crypto'
export function extractInlineImages(html:string){
  const images:{cid:string;type:string;name:string;data:Buffer}[]=[]
  let total=0
  const replaced=html.replace(/\bsrc\s*=\s*(["'])(data:image\/(png|jpeg|webp|gif);base64,([a-z\d+/=]+))\1/gi,(_all,quote,source,format,base64)=>{
    const data=Buffer.from(base64,'base64')
    const png=data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpeg=data[0]===255&&data[1]===216&&data[2]===255,gif=data.subarray(0,6).toString().match(/^GIF8[79]a$/),webp=data.subarray(0,4).toString()==='RIFF'&&data.subarray(8,12).toString()==='WEBP'
    if(!({png,jpeg,gif,webp} as Record<string,unknown>)[String(format).toLowerCase()])throw new Error('Imagem incorporada invalida')
    const cid=`hub-${createHash('sha256').update(data).digest('hex').slice(0,24)}@inline`
    if(!images.some(image=>image.cid===cid)){total+=data.length;if(images.length>=5||total>2000000)throw new Error('Use ate 5 imagens incorporadas, total de 2 MB');images.push({cid,type:`image/${String(format).toLowerCase()}`,name:`imagem-${images.length+1}.${format}`,data})}
    return `src=${quote}cid:${cid}${quote}`
  })
  return {html:replaced,images}
}
