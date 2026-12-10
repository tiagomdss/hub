export const calendarKinds={appointment:'Compromisso',meeting:'Reunião',reminder:'Lembrete',focus:'Bloqueio de horário'} as const
export type CalendarKind=keyof typeof calendarKinds
export const calendarKindColors:Record<CalendarKind,string>={appointment:'var(--event-appointment,#3978ce)',meeting:'var(--event-meeting,#238278)',reminder:'var(--event-reminder,#b5732f)',focus:'var(--event-focus,#647890)'}
export function calendarKind(categories:unknown,title=''):CalendarKind{
  const values=(Array.isArray(categories)?categories:[categories]).map(value=>typeof value==='string'?value:String((value as any)?._content||''))
  const explicit=(Object.keys(calendarKinds) as CalendarKind[]).find(key=>values.includes('Hub NTL: '+calendarKinds[key]))
  if(explicit)return explicit
  const normalized=title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  return /\breuniao\b/.test(normalized)?'meeting':'appointment'
}
