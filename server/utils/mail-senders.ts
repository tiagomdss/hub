import type {H3Event} from 'h3'
import {soap} from './carbonio'

export const trustedPref = 'zimbraPrefMailTrustedSenderList'
const array = (value: any): any[] => Array.isArray(value) ? value : value == null ? [] : [value]
export const senderValues = (value: any): string[] => array(value)
  .map(item => typeof item === 'string' ? item : item?._content)
  .filter((item): item is string => typeof item === 'string' && !!item)

export async function trustedSenders(event: H3Event, token: string) {
  const data = await soap(event, 'GetPrefsRequest', {pref:[{name:trustedPref}]}, token)
  const attrs = data?._attrs ?? data?.prefs?._attrs ?? data?.pref?._attrs
  if (attrs && Object.hasOwn(attrs, trustedPref)) return senderValues(attrs[trustedPref])
  return senderValues(array(data?.pref ?? data?.prefs?.pref).filter(item => item?.name === trustedPref))
}

export async function senderLists(event: H3Event, token: string) {
  const [trusted, spam] = await Promise.all([
    trustedSenders(event, token),
    soap(event, 'GetWhiteBlackListRequest', {}, token)
  ])
  return {trusted, allowed:senderValues(array(spam.whiteList)[0]?.addr), blocked:senderValues(array(spam.blackList)[0]?.addr)}
}

export async function swapSpamSenders(event:H3Event, token:string, target:'blocked'|'allowed', addresses:string[]) {
  if (!addresses.length) return
  const spam = await soap(event,'GetWhiteBlackListRequest',{},token)
  const destination = target === 'blocked' ? 'blackList' : 'whiteList'
  const opposite = target === 'blocked' ? 'whiteList' : 'blackList'
  const current = senderValues(array(spam[destination])[0]?.addr)
  const other = senderValues(array(spam[opposite])[0]?.addr)
  const keys = new Set(addresses.map(value => value.toLowerCase()))
  const additions = addresses.filter(value => !current.some(item => item.toLowerCase() === value.toLowerCase()))
  if (additions.length && current.length + additions.length > 100) throw new Error('Sender list limit')
  const removals = other.filter(value => keys.has(value.toLowerCase()))
  if (!additions.length && !removals.length) return
  await soap(event,'ModifyWhiteBlackListRequest',{
    ...(additions.length ? {[destination]:{addr:additions.map(_content => ({op:'+',_content}))}} : {}),
    ...(removals.length ? {[opposite]:{addr:removals.map(_content => ({op:'-',_content}))}} : {})
  },token)
  const updated = await soap(event,'GetWhiteBlackListRequest',{},token)
  const kept = new Set(senderValues(array(updated[destination])[0]?.addr).map(value => value.toLowerCase()))
  const removed = new Set(senderValues(array(updated[opposite])[0]?.addr).map(value => value.toLowerCase()))
  if ([...keys].some(key => !kept.has(key) || removed.has(key))) throw new Error('Sender list update not confirmed')
}
