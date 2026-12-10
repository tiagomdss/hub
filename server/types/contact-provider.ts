export type DirectoryIdentity = { issuer:string; subject:string; tenant?:string }
export type DirectoryContact = { name:string; email:string }
// Future server-only adapter. Identity must come from a validated SSO session,
// never query parameters. LDAP bind credentials must never reach the browser.
export interface CorporateContactProvider {
  search(query:string,identity:DirectoryIdentity,signal?:AbortSignal):Promise<DirectoryContact[]>
}
