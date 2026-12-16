import {createHash} from 'node:crypto'
import {calendarImportSizeLabel,maxCalendarImportBytes} from '../../shared/calendar-import-limits.ts'
export {maxCalendarImportBytes}

// Escaped CRLFs, quotes and backslashes can double the size of valid ICS data in JSON.
export const maxCalendarImportBodyBytes = maxCalendarImportBytes * 2 + 4096

export function prepareCalendarImport(raw: unknown, namespace = '') {
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > maxCalendarImportBytes || /[\x00-\x08\x0b\x0c\x0e-\x1f\ufffd]/.test(raw)) {
    throw new Error(`Use um arquivo ICS válido, em UTF-8, de até ${calendarImportSizeLabel}.`)
  }
  const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n|\r/g, '\n').replace(/\n[ \t]/g, '').trim().split('\n')
  const stack: string[] = []
  const output: string[] = []
  const seen = new Set<string>()
  let calendars = 0, events = 0, recurring = 0, guests = 0, alarms = 0, eventHasUid = false
  for (const line of lines) {
    if (!line) continue
    const component = /^(BEGIN|END):([A-Z]+)$/i.exec(line)
    const parent = stack.at(-1)
    if (component?.[1]?.toUpperCase() === 'BEGIN') {
      const name = component[2]!.toUpperCase()
      const valid = (!parent && name === 'VCALENDAR' && ++calendars === 1)
        || (parent === 'VCALENDAR' && ['VEVENT','VTIMEZONE'].includes(name))
        || (parent === 'VEVENT' && name === 'VALARM')
        || (parent === 'VTIMEZONE' && ['STANDARD','DAYLIGHT'].includes(name))
      if (!valid) throw new Error('O arquivo deve conter um calendário de eventos. Tarefas e outros componentes não são importados.')
      stack.push(name)
      if (name === 'VEVENT') { events++; eventHasUid = false }
      if (name === 'VALARM') { alarms++; continue }
    } else if (component?.[1]?.toUpperCase() === 'END') {
      if (component[2]!.toUpperCase() !== parent) throw new Error('Estrutura ICS incompleta.')
      stack.pop()
      if (parent === 'VALARM') continue
      if (parent === 'VEVENT' && !eventHasUid) throw new Error('Há um evento sem identificador no arquivo.')
    } else {
      if (!parent || !/^[A-Z0-9-]+[;:]/i.test(line)) throw new Error('Estrutura ICS inválida.')
      if (parent === 'VALARM') continue
      if (/^(METHOD|ATTENDEE|ORGANIZER|ATTACH)[;:]/i.test(line)) {
        if (/^ATTENDEE[;:]/i.test(line)) guests++
        continue
      }
      if (parent === 'VEVENT' && /^RRULE:/i.test(line)) recurring++
      if (parent === 'VEVENT' && /^UID:/i.test(line)) {
        const uid = line.slice(4)
        if (!uid.trim() || eventHasUid) throw new Error('Identificador de evento inválido.')
        eventHasUid = true
        seen.add(uid)
      }
    }
    output.push(line)
  }
  if (stack.length || calendars !== 1 || !events || events > 2000) throw new Error('O arquivo deve conter de 1 a 2.000 registros de eventos completos.')
  const content = output.join('\r\n') + '\r\n'
  const digest = createHash('sha256').update(content).digest('hex')
  // New UIDs keep imports from updating appointments in other mailbox calendars.
  const ics = content.replace(/^UID:([^\r\n]+)$/gmi, (_, uid:string) =>
    'UID:' + createHash('sha256').update(digest).update('\0').update(namespace).update('\0').update(uid).digest('hex') + '@hub-import')
  return {ics,digest,summary:{events,series:seen.size,recurring,guests,alarms}}
}
