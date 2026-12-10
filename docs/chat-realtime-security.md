# Chat realtime security: local implementation, not certification

## Data flow

Messages remain durable, parameterized MySQL writes through authenticated same-origin HTTP endpoints. A post-commit WebSocket event contains only `{type: 'changed', room: UUID}`. The server queries current membership before choosing recipients; clients cannot publish messages or subscribe to arbitrary users/rooms through the socket. Message content is fetched through the same authenticated, membership-checked HTTP reader. Delivery loss is recovered by loading current state on reconnect, focus, visibility change or explicit refresh. There is no five-second message polling.

The bell appears beside the account menu, shows per-user unread message counts and opens the selected conversation. Notifications omit message bodies. Read watermarks live in `hub_chat_reads`, are monotonic and exclude one's own messages from unread counts. A read update emits only the room invalidation to its authorized members so senders can refresh their aggregate receipt. Sender-only receipt counts are returned by the authenticated HTTP history route, without individual reader identities. Opening the bell does not mark messages read. The Chat advances its read marker only for the active, visible, focused conversation at the bottom of its loaded history, with the history container inside the browser viewport. This is a client visibility heuristic, not proof of human attention. Older history pagination remains future work.

Message UI distinguishes sending (clock), uncertain send (retry), server persistence and availability (two gray checks), and read by all other current members (two blue checks). Gray checks do not claim that an offline device received anything. An outgoing bubble appears immediately and retains its request ID across retries; a matching server echo also confirms persistence after a lost HTTP response. Entry/check/bell animations honor reduced-motion settings.

Socket upgrades bypass Nitro HTTP middleware. The H3 event used to authenticate them must initialize `event.context.nitro` before directory helpers call `useRuntimeConfig(event)`. Without it, a valid session cookie still fails the handshake with a runtime configuration error. A regression test covers this context and cookie preservation.

## Controls implemented

- Existing HttpOnly, SameSite=strict session cookie; no bearer token in a URL or browser storage.
- Mandatory exact Origin validation; fixed socket path; query strings rejected. Non-local configured HTTP origins are refused.
- UDM resolution to one unambiguous active UUID at handshake. Client input cannot choose that UUID.
- Session validity checked on every incoming command, before outgoing delivery and by heartbeat. Logout immediately triggers revalidation; expired/revoked sessions are closed. Connections renew authorization at most every five minutes, including another UDM lookup (the directory cache lasts up to 60 seconds).
- Socket transport maxPayload 128 bytes, no per-message compression, no binary commands or client subscriptions, only a bounded heartbeat command.
- Three sockets per account, 300 global, connection/frame budgets, bounded rate-limit maps, heartbeat cleanup and slow-client output-buffer limits.
- Chat write/read budgets and short, generic errors. Post-commit notification failures do not roll back or falsely reject a message already persisted.
- Security logs contain event/reason/timestamp only, no cookie, token, message, email or request URL.
- Text remains Vue-escaped, never injected as HTML. SQL remains parameterized. Notification counters come from the server, not client assertions.
- Browser state is reset on account change/logout, including pending socket handlers and counters. Reconnect uses exponential backoff and jitter; a rejected session does not reconnect forever.

## Local vs production

The socket listener is Node `ws` on **127.0.0.1:8773** (not Nitro's experimental WebSocket transport), separate from Hub HTTP port 8772. No firewall change, worker installation or Nextcloud access occurs. The local socket is plaintext loopback only; this is not end-to-end encryption.

For production set `NUXT_REALTIME_ORIGIN=https://<hub-host>` and `NUXT_REALTIME_URL=wss://<hub-host>/ws`. A trusted reverse proxy must terminate TLS and forward `/ws` upgrades to the internal listener `/chat`, preserving Origin and Cookie. Do not infer allowed origins from forwarded user-controlled headers. The reverse proxy must impose its own header/body/connection/IP limits and TLS policy. The backend does not accept remote plaintext origins. An HTTP-only external browser URL is not a supported production deployment.

This broker is **single-process**. Do not scale Hub replicas without an authenticated shared event bus (for example Redis) and a shared/revocable session store. Cross-instance delivery, shared rate limits and durable event outbox are not implemented. Reconnect/focus recovers current database state, but a missed hint while a socket stays open does not have a delivery guarantee. Calls still have the previously documented WebRTC timeout and no incoming call/ringing notifications yet.

## ISO/IEC 27001 boundary

These technical controls may support access-control, secure-development and monitoring evidence. They do **not** establish ISO/IEC 27001 conformity or certification. The standard concerns an information security management system and its scoped risks/processes: https://www.iso.org/standard/27001

Before production: threat model, risk register, access reviews, Keycloak MFA/session integration, TLS validation, encryption-at-rest and key management, least-privilege review, backup/restore tests, retention/deletion policy, centralized protected audit logs, incident response, dependency remediation, independent security testing and real multi-user/load tests. No automatic backup or production cutover has been performed here.

Dependency audit during this change still reports 11 high-severity findings in the existing Nuxt/Nitro/transitive dependency tree. The suggested automated change includes a Nuxt downgrade, so `audit fix --force` was not applied. This is a production blocker to assess and remediate, not an assertion that each advisory is exploitable in this pilot.

## Verification

- `npm test` includes real loopback sockets with synthetic identities: reject wrong Origin, missing authentication, attempted room subscription, oversized payload, excessive concurrent connections, revoked sessions; directed delivery does not reach the other user.
- `node --experimental-strip-types --env-file=.env scripts/verify-chat-notifications.mjs` checks MySQL unread counts, outsider isolation, monotonic watermarks and duplicate-read suppression with synthetic data and rollback.
- Runtime handshake smoke tests reject unauthenticated and cross-origin requests; authenticated two-account browser behavior still requires a current Hub login and UI validation.

Current validation: 118 tests passed; TypeScript and production build passed; local MySQL notification verification passed; actual running Hub rejected invalid-origin and unauthenticated handshakes. The browser automation session could not inspect the UI due to its URL policy, so a visual/two-account acceptance check remains pending. These results are not a penetration test or an ISO audit.
