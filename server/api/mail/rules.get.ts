import {session,soap} from '../../utils/carbonio'
import {list} from '../../utils/mail-model'
import {versionOf} from '../../utils/mail-preference-tools'
export default defineEventHandler(async event=>{
  const user=session(event),response=await soap(event,'GetFilterRulesRequest',{},user.token),rules=list<any>(response.filterRules?.filterRule)
  return {version:versionOf(rules),rules:rules.map(rule=>({name:String(rule.name||''),active:rule.active===true||['1','true'].includes(String(rule.active)),managed:String(rule.name||'').startsWith('Hub · ')}))}
})
