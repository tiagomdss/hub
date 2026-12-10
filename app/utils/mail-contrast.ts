import {readableMailColor,type RGB} from '~~/shared/mail-contrast'
function rgba(value:string):[number,number,number,number]|null{
  const match=value.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/)
  return match?[Number(match[1]),Number(match[2]),Number(match[3]),match[4]===undefined?1:Number(match[4])]:null
}
export function improveMailContrast(doc:Document){
  const view=doc.defaultView
  if(!view||!doc.body)return
  const backgrounds=new WeakMap<Element,RGB>()
  let visited=0
  function visit(element:HTMLElement,parentBackground:RGB){
    if(++visited>12000)return
    const styles=view!.getComputedStyle(element),background=rgba(styles.backgroundColor)
    const effective:RGB=background?parentBackground.map((channel,index)=>channel*(1-background[3])+background[index]!*background[3]) as RGB:parentBackground
    backgrounds.set(element,effective)
    // Only visible text: images/logos and original background colors are untouched.
    const text=[...element.childNodes].some(node=>node.nodeType===3&&!!node.textContent?.trim())
    if(text&&styles.display!=='none'&&styles.visibility!=='hidden'){
      const foreground=rgba(styles.color)
      if(foreground){const color=readableMailColor(foreground.slice(0,3) as RGB,effective);if(color)element.style.setProperty('color',color,'important')}
    }
    for(const child of element.children)visit(child as HTMLElement,backgrounds.get(element)!)
  }
  visit(doc.body,[255,255,255])
}
