import {versionOf} from './mail-preference-tools.ts'
import {preferenceValue} from './soap-preferences.ts'
export const forwardingKeys=['zimbraPrefMailForwardingAddress','zimbraPrefMailLocalDeliveryDisabled']
export function forwardingSettings(response:any){
  const value=(name:string)=>preferenceValue(response,name)
  const addresses=value(forwardingKeys[0]!).trim(),keepCopy=value(forwardingKeys[1]!)!=='TRUE'
  const settings={addresses,enabled:!!addresses,keepCopy}
  return {...settings,version:versionOf(settings)}
}
export function forwardingPayload(body:any,account:string){
  if(body?.confirmed!==true||typeof body.enabled!=='boolean'||typeof body.addresses!=='string'||body.addresses.length>2000||!(/^[a-f\d]{64}$/).test(body.version||''))throw new Error('Configuração inválida')
  const addresses=[...new Set(body.addresses.split(/[;,\s]+/).filter(Boolean).map((value:string)=>value.toLowerCase()))] as string[]
  if(addresses.length>10||addresses.some(value=>value.length>254||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(value)))throw new Error('Informe até 10 endereços de e-mail válidos')
  if(body.enabled&&!addresses.length)throw new Error('Informe pelo menos um destinatário')
  if(addresses.includes(account.toLowerCase()))throw new Error('Não encaminhe para a própria conta')
  return [{name:forwardingKeys[0]!,_content:body.enabled?addresses.join(','):''},{name:forwardingKeys[1]!,_content:'FALSE'}]
}
