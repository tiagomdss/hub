# Local trash retention

- Scope: local Windows installation and beta-arquivos-teste only.
- Administrators: exact authenticated accounts tiago.martins@ntl.com.br and
  wagner.calazans@ntl.com.br. This allowlist is temporary, not LDAP group lookup.
- Trash expires 30 days after its server-side created timestamp (time of deletion).
- Expired items cannot be restored. Cleanup runs through an authenticated,
  origin-checked POST when an administrator opens Trash. It is not a background
  scheduler and does not run when the local server is stopped.
- Permanent deletion requires confirmation and backend administrator validation.
  It removes only the data child of a validated trash UUID. Active files and
  editing versions are not eligible. Metadata remains for diagnosis.
- Both manual and retention deletion use the operation journal and file audit.
- Storage snapshots/backups are independent and are not purged by this module.
- The local SMB provider uses the Windows session; the allowlist does not grant
  AD impersonation or change storage ACLs for Wagner.

Validation: automated tests use temporary directories and an injected clock.
No real storage data is permanently deleted as part of validation.
