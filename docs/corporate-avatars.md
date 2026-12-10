# Corporate avatars

The Hub reads professional photos through an authenticated `/api/directory/avatar/<UDM UUID>` endpoint. Only corporate-domain sessions may resolve active directory contacts. The browser never receives UDM credentials or sends cookies/credentials to the external image service.

By default, the backend reads `jpegPhoto` from UDM using an exact entryUUID filter, selecting only photo and identity validation fields. It rejects missing, ambiguous or disabled identities. Photos are not included in bulk contact responses. Credentials stay on the backend and TLS validation remains enabled.

`NUXT_AVATAR_TEMPLATE` optionally overrides UDM with a confirmed HTTPS photo URL on `avatar.ntl.com.br`, with `{uid}`, `{email}` or `{id}` placeholders. The Hub encodes values, rejects other hosts/ports/credentials and refuses redirects.

Only JPEG, PNG and WebP magic bytes are accepted, with a 512 KB maximum body and a five-second deadline. SVG/HTML are not served. A bounded in-memory server cache lasts five minutes; responses remain private/no-store. The UI uses initials if a photo is absent, unsupported or unavailable. Group conversations retain their group initials.

Photos are used in the logged-in profile, ID NTL contacts, chat person selection, direct-conversation list and conversation heading. Personal/external contacts are not automatically matched to a corporate identity.
