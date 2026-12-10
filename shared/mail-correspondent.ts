import {displayPersonName} from './person-name.ts'

export function mailCorrespondent(message:{sender:string;to?:{name:string;address:string}[]},folder:string){
  if(folder!=='5')return displayPersonName(message.sender)
  const recipients=(message.to||[]).map(person=>person.name.trim()?displayPersonName(person.name):person.address.trim()).filter(Boolean)
  return 'Para: '+(recipients.length?recipients.join(', '):'Destinatário não informado')
}
