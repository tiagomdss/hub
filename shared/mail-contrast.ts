export type RGB=[number,number,number]
export function luminance(color:RGB){
  const linear=color.map(value=>{const v=value/255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4})
  return linear[0]!*0.2126+linear[1]!*0.7152+linear[2]!*0.0722
}
export function contrastRatio(first:RGB,second:RGB){const a=luminance(first),b=luminance(second);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)}
export function readableMailColor(foreground:RGB,background:RGB){
  if(contrastRatio(foreground,background)>=4.5)return null
  const white:RGB=[255,255,255],dark:RGB=[32,51,74]
  return contrastRatio(white,background)>contrastRatio(dark,background)?'#ffffff':'#20334a'
}
