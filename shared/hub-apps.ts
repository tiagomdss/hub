/** Navigation metadata only. App access must still be authorized by the server. */
export const hubApps = [
  {id:'mail', hash:'#correio', label:'Correio', path:'M3 5h18v14H3z M3 6l9 7 9-7'},
  {id:'calendar', hash:'#calendario', label:'Calendário', path:'M4 5h16v15H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2'},
  {id:'contacts', hash:'#contatos', label:'Contatos', path:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M3 20v-2a7 4 0 0 1 14 0v2 M17 7h4 M18 11h3'},
  {id:'files', hash:'#arquivos', label:'Arquivos', path:'M3 6h7l3 3h8v11H3z'},
  {id:'chat', hash:'#chat', label:'Chat', path:'M21 11a8 8 0 0 1-8 8H8l-5 3 1.5-6A8.5 8.5 0 1 1 21 11z M8 9h9 M8 13h6'},
  {id:'pst', hash:'#pst', label:'Arquivo PST', path:'M4 8h16v13H4z M3 3h18v5H3z M9 12h6'}
] as const

export type HubApp = (typeof hubApps)[number]
export type HubAppId = HubApp['id']
export type HubAppAvailability = Record<HubAppId, boolean>

export function availableHubApps(modules:HubAppAvailability) {
  return hubApps.filter(app => modules[app.id])
}

export function resolveHubApp(hash:string, modules:HubAppAvailability):HubApp {
  return hubApps.find(app => app.hash === hash && modules[app.id]) ?? hubApps[0]
}
