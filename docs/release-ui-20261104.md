# Beta UI release - 2026-11-04

## Scope

- Publish the existing local Nuxt UI work for mail, calendar and contacts.
- Include folder restore safeguards, Teams invitation parsing and session write-ledger hardening.
- Keep optional Chat, Calls, Files and PST modules disabled in the existing deployment.
- Do not change SQL data, Secrets, proxy routes, storage mounts or Nextcloud.

## Preflight

- 281 tests passed; one PST fixture test skipped.
- Nuxt typecheck passed.
- Existing deployment: srv/beta, k8s-worker-003, docker.io/library/beta:523d19f.
- Build on worker 001, then import the image into worker 003 containerd.
- Update only the existing beta container image after the build succeeds.

## Validation and rollback

Verify rollout, node placement, readiness, public HTTPS and unauthenticated API rejection.
Deployment uses Recreate and process-local sessions: users must sign in again.
Authenticated mail writes are not part of deployment validation.
Preserve docker.io/library/beta:523d19f on worker 003 for rollback.
To revert, set srv/beta container beta back to that image and verify rollout.

UI migration remains incremental; this release does not certify all optional modules
or replace the remaining composer/document CSS.

## Publication result

- Source commit: 9bf0798fc18fb2a444fb1419e26daa23297d20c6, pushed to origin/main.
- Linux build completed successfully; the first npm download timed out and the
  retry with host networking succeeded.
- Isolated image startup returned HTTP 200 from /api/health/live.
- Image: docker.io/library/beta:9bf0798.
- Image index digest: sha256:acc4dc8f0ebefcc229bafc852da3942f54e05393502f2df970f08dd1226deb7a.
- Image imported into worker 003; deployment rollout completed successfully.
- Pod beta-8467b94849-wpk9k: Ready 1/1 on k8s-worker-003, zero restarts at validation.
- Public HTTPS: /, /api/health/live and /api/health/ready returned 200;
  /api/mail/folders returned 401 without a session.
- Service endpoint: 10.244.5.127:3000. Startup logs showed the HTTP listener.
- Previous image 523d19f retained. Private deployment backup on worker 001:
  /root/beta-releases/9bf0798/deployment-before.yaml.
- Post-deployment visual and authenticated checks were not performed: browser
  automation was disabled in Work settings. No real mail writes were tested.
