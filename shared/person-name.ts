// Presentation only: never rewrite addresses or identity records.
export function displayPersonName(value:string){
  if(!value||value.includes('@'))return value
  const particles=new Set(['da','das','de','do','dos','e'])
  return value.replace(/\p{L}[\p{L}\p{M}]*/gu,(word,index)=>{
    if(word!==word.toLocaleLowerCase('pt-BR'))return word
    if(index>0&&particles.has(word))return word
    return word.charAt(0).toLocaleUpperCase('pt-BR')+word.slice(1)
  })
}
