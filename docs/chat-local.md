# Chat Hub: local pilot

The Chat app is available at `#chat` after the normal Hub login. It uses the existing private MySQL connection. No Nextcloud or worker changes are involved.

## Implemented

- Individual conversations and work groups using active UDM contacts.
- Actor identity resolved server-side from the authenticated Carbonio email to one unambiguous UDM UUID. Membership stores the UUID, not the mutable email. Future Keycloak authentication must map to the same UUID; this is not an OIDC integration yet.
- Transactional room creation, a unique direct-conversation pair, membership checks on every read/send and foreign-key enforcement on senders.
- Plain text only, rendered with Vue escaping; bounded JSON and message length; origin validation on POST.
- Client-generated message IDs retained after an uncertain result. Retrying the same payload returns the existing result without inserting another message.
- Per-conversation in-memory drafts, cleared by logout/unmount. They are not saved to disk yet.

## Deliberate pilot limits

- Authenticated WebSocket invalidation replaces five-second polling; the account-adjacent bell shows persisted unread counts even in other apps. See `chat-realtime-security.md` for transport controls, test evidence and production limitations. Docked message windows are not implemented yet.
- Latest 100 messages per conversation and latest 200 conversations. Older messages remain in MySQL; history pagination and search are pending.
- LiveKit call integration has a pre-join screen, microphone/camera controls, screen sharing, remote tracks, participant display, reconnect state, audio playback unlock, device selectors and a minimized panel that remains available in other Hub apps. Call tokens last 90 seconds and carry one conversation grant, issued only after authenticated UDM resolution and MySQL membership verification. They do not grant room management. Expiration limits new connections, not the duration of an established call.
- No incoming ringing/accept/decline workflow yet. Participants enter the same conversation's room themselves. Muting/turning off video, leaving or logging out stops local tracks. Navigating between Hub apps does not end an active call.
- The local LiveKit installation is pinned to 1.13.10 from the official release with SHA-256 verification. It binds to loopback and is not accessible to another computer. No external-network quality claim is possible from this setup.
- Standard WebRTC echo/noise suppression is enabled. No licensed enhanced noise filter, recording or end-to-end encryption is configured. Media uses WebRTC transport encryption; the self-hosted SFU is trusted.
- Sender-visible sent/read receipts and partial group read counts are implemented using persisted read watermarks. No device-delivery acknowledgement is implemented. Attachment upload, voice messages, reactions, membership editing, moderation, retention controls and end-to-end encryption remain pending.
- The server can read message contents. Do not use this pilot for sensitive production conversations.
- Production requires rate limiting, auditing, session lifecycle tests, load tests and a dedicated media/network validation stage.
- Talk import, production backup/restore and cutover are later stages. Do not shut down Nextcloud.

## Local validation

Run `node scripts/migrate-chat-local.mjs` in the normal Windows environment to apply migration 002 to the dedicated loopback instance. It reads the existing protected administrator credentials without displaying them; application privileges remain unchanged.

Run `node --env-file=.env scripts/verify-chat-local.mjs` to test synthetic data in a rolled-back transaction. Unit tests run through `npm test`; type checks through `npm run typecheck` using the supported Node version.

Browser validation requires a current authenticated Hub session. Test two different real accounts explicitly before claiming end-to-end delivery or account isolation in the UI.

## Media pilot

`node scripts/setup-livekit-local.mjs` installs the official Windows x64 release into `%LOCALAPPDATA%/HubNTL/livekit`, protects that folder, generates private random keys, appends private `NUXT_LIVEKIT_*` variables to `.env`, and starts a hidden process. It refuses existing configuration. It does not open firewall rules, register startup tasks, deploy to a worker or connect to Nextcloud.

Restart the local Nuxt dev server after setup to load its new environment. Restart the media process later using `%LOCALAPPDATA%/HubNTL/livekit/start.ps1`. Logs and configuration stay in the protected folder. Never print the YAML or browser join tokens.

`node --env-file=.env scripts/verify-livekit-local.mjs` tests the authenticated server API with a disposable synthetic room, then deletes that synthetic room. This tests neither WebRTC media delivery nor microphone/camera quality.

`node --env-file=.env scripts/verify-livekit-media.mjs` attempts two synthetic WebRTC participants with generated audio and generated video in camera/screen-source tracks. No physical input is used. On this Windows loopback-only pilot, the first validation failed with `wait_pc_connection timed out` during connect, before frames were published. The media path is therefore NOT validated. Do not widen network bindings or firewall permissions automatically to work around it. Browser UI inspection was also blocked by the browser tool policy in that session.

Validated so far: 115 unit tests, TypeScript, production build, authenticated local media API, scoped short-lived token verification, and loopback-only TCP/UDP listeners (signaling TCP 7880, media UDP 7882, RTC TCP disabled). Actual browser media delivery, multi-user calls and audio quality remain pending.

Before production: test two browsers/devices, microphone permissions and denial, camera toggle, screen chooser cancellation, audio playback, headset switching, network loss, leave during connection, logout cleanup, and quality under load. A real multi-computer pilot requires HTTPS/WSS, explicit network binding, TURN/firewall planning and user-approved media permissions; never expose this loopback config as production.
