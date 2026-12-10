import {list} from './mail-model.ts'
export function participationDetails(comp:any,account:string){
  const organizer=String(comp.or?.a||'').toLowerCase()
  const participants=list<any>(comp.at).map(item=>({email:String(item.a||'').toLowerCase(),name:String(item.d||item.a||''),status:String(item.ptst||'NE')})).filter(item=>item.email)
  const self=participants.find(item=>item.email===account.toLowerCase())
  const invitation=list<any>(comp.at).find(item=>String(item.a||'').toLowerCase()===account.toLowerCase())
  const requested=invitation?.rsvp??comp.rsvp
  return {organizer,participants,ownParticipation:self?.status||'',canReply:!!organizer&&organizer!==account.toLowerCase()&&!!self&&comp.status!=='CANC'&&!comp.recur&&!comp.ex,replyRequested:requested===true||String(requested)==='1'}
}
export function validateInviteReply(body:any){
  if(body?.confirmed!==true||typeof body.id!=='string'||!/^\d+$/.test(body.id)||typeof body.version!=='string'||!/^[a-f\d]{64}$/.test(body.version)||typeof body.requestId!=='string'||!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(body.requestId)||!['ACCEPT','DECLINE','TENTATIVE'].includes(body.verb))throw new Error('Resposta ao convite inválida')
  return {id:body.id as string,version:body.version as string,requestId:body.requestId as string,verb:body.verb as 'ACCEPT'|'DECLINE'|'TENTATIVE'}
}
