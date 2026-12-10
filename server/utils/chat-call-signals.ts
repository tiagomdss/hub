import {randomUUID} from 'node:crypto'
import type {ChatCallNotice} from '../../shared/chat-calls.ts'
type Call={id:string;room:string;title:string;caller:string;name:string;video:boolean;expires:number;ringUntil:number;members:Set<string>;accepted:Set<string>;declined:Set<string>}
export class ChatCallSignals{
  private calls=new Map<string,Call>()
  private prune(now:number){for(const [id,call] of this.calls)if(call.expires<=now)this.calls.delete(id)}
  has(id:string){this.prune(Date.now());return this.calls.has(id)}
  start(room:string,title:string,caller:string,name:string,video:boolean,members:string[],now=Date.now()){
    this.prune(now)
    if(this.calls.size>=200||members.length<2||!members.includes(caller)||members.length>150)throw new Error('Invalid call')
    if([...this.calls.values()].some(c=>[...c.members].some(id=>members.includes(id)&&!c.declined.has(id)&&(c.accepted.has(id)||c.ringUntil>now))))throw new Error('Busy')
    const call:Call={id:randomUUID(),room,title,caller,name,video,expires:now+45000,ringUntil:now+45000,members:new Set(members),accepted:new Set([caller]),declined:new Set()}
    this.calls.set(call.id,call);return this.notice(call,caller)
  }
  private notice(c:Call,user:string):ChatCallNotice{return {id:c.id,room:c.room,title:c.title,caller:c.caller,name:c.name,video:c.video,expires:c.expires,status:c.accepted.size>1?'active':'ringing',outgoing:c.caller===user,accepted:c.accepted.has(user)}}
  list(user:string,now=Date.now()){this.prune(now);return [...this.calls.values()].filter(c=>c.members.has(user)&&!c.declined.has(user)&&(c.accepted.has(user)||c.ringUntil>now)).map(c=>({...this.notice(c,user),expires:c.accepted.has(user)?c.expires:c.ringUntil}))}
  change(id:string,user:string,action:'accept'|'decline'|'end',now=Date.now()){
    this.prune(now);const c=this.calls.get(id)
    if(!c||!c.members.has(user)||c.declined.has(user))throw new Error('Call unavailable')
    if(action==='accept'){if(!c.accepted.has(user)&&c.ringUntil<=now)throw new Error('Call expired');c.accepted.add(user);c.expires=now+7200000}
    else if(c.caller===user){this.calls.delete(id)}
    else{c.accepted.delete(user);c.declined.add(user);if([...c.members].every(member=>member===c.caller||c.declined.has(member)))this.calls.delete(id)}
    return c.room
  }
  media(id:string,user:string,room:string,now=Date.now()){
    this.prune(now);const c=this.calls.get(id)
    if(!c||c.room!==room||!c.accepted.has(user)||c.declined.has(user))throw new Error('Call unavailable')
    return {id:c.id,video:c.video}
  }
}
export const chatCallSignals=new ChatCallSignals()
