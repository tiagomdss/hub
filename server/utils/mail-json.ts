import {createError,type H3Event} from 'h3'
export async function mailJson(event:H3Event,max=20000){
  let bytes=0;const chunks:Buffer[]=[]
  for await(const chunk of event.node.req){const data=Buffer.from(chunk);bytes+=data.length;if(bytes>max)throw createError({statusCode:413,statusMessage:'Requisição muito grande'});chunks.push(data)}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw createError({statusCode:400,statusMessage:'Requisição inválida'})}
}
