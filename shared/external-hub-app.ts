/** Only this projection can cross the authenticated API boundary. */
export const externalHubIcons = ['globe', 'pen', 'book', 'briefcase', 'users'] as const
export type ExternalHubAppIcon = (typeof externalHubIcons)[number]
export interface ExternalHubApp {
  id: string
  label: string
  description: string
  url: string
  mode: 'embed' | 'new-tab'
  icon: ExternalHubAppIcon
}
