# Optional deployment modules

The default installation is the first delivery: Mail, Calendar and Contacts, sharing the existing authenticated account and preferences. Chat and Calls are disabled by default. No existing chat data or code is deleted.

| Profile | NUXT_PUBLIC_MODULES_CHAT | NUXT_PUBLIC_MODULES_CALLS |
| --- | --- | --- |
| First delivery | false | false |
| Mail plus messaging/groups | true | false |
| Mail plus messaging and calls | true | true |

Only boolean true or the exact environment value `true` enables an optional module. Calls require Chat. These are deployment settings, not user preferences; changing browser state cannot enable the backend. Restart after changing configuration.

Disabled modules return 404 before authentication on their API namespace. Every chat identity lookup also guards the module; call token, signaling and history handlers independently require Calls. Mail/calendar/directory/preferences routes remain unchanged. The WebSocket listener is not started when Chat is disabled. The client does not start realtime requests, render chat navigation, notification bell or call overlays. Chat/call components are lazy-loaded. An old `#chat` link returns to `#correio` in the first-delivery profile.

LiveKit remains a separate process, not a Nuxt child. Its local launcher refuses to start unless both modules are explicitly enabled. Disabling flags does not kill externally managed processes; stop the corresponding dedicated LiveKit service/container as part of deployment. Keep its credentials and data private. MySQL remains available to the core suite; chat tables are preserved but unused. Fresh core installations need only migration 001; optional chat migrations 002-005 are applied explicitly using the local migration script during development.

This is runtime capability separation in one source repository and optional services, not independently versioned distributions. The dependency tree still includes the optional SDKs. A standalone Chat installation still needs decoupling from Carbonio authentication or the planned Keycloak integration; it is not delivered by these flags. No DC deployment, production SSO, dependency remediation or backup/restore certification is implied.

Release checks: core browser navigation and API flows, per-user preference isolation, directory fallback, sanitization and attachment handling, SMTP/IMAP/CalDAV availability, timezone and recurrence, backups with tested restore, TLS and production headers, logging without secrets, dependency remediation, and a restricted user pilot before company-wide rollout.
