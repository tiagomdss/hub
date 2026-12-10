# Local Nuxt UI migration

This is a working checklist, not a completion report. No production publication is authorized.

## Required completion gates

- All application controls, layouts and motion use Nuxt UI or Tailwind utilities/theme.
- Existing mail, calendar, contacts, authentication and optional-module guards remain functional.
- Legacy global styles are removed only after their consumers are migrated and verified.
- Email iframe/document formatting, rich editor content and runtime colors retain their required isolation.
- Typecheck, complete test suite and production build pass on the supported Node runtime.
- Browser checks cover narrow mobile, tablet, laptop and wide desktop, light/dark themes, keyboard and reduced motion.
- Local HTTP server remains available on 127.0.0.1:8772.
- No push, remote configuration or deployment is performed.

## Integration findings still open

- Legacy global CSS remains loaded in nuxt.config.ts.
- Parked file/chat/PST modules still contain legacy component styles.
- Legacy-selector tests have been updated; rerun the complete suite on the supported Node runtime after each migration batch.
- Complete authenticated visual coverage is still required; the 2026-11-03 batch below records the narrower checks already performed.

## Local migration batch, 2026-11-03

- Started the existing local MySQL and Nuxt server on 127.0.0.1:8772; no production deployment.
- Migrated MailFolderManager's four overlapping scoped style blocks to template Tailwind utilities and replaced its remaining native list button with UButton. Selection exposes aria-pressed; confirmation and protected-folder guards are unchanged.
- Migrated MailPaneResizers geometry and hover/focus/drag states to Tailwind utilities. Runtime pane widths remain CSS variables; pointer and keyboard behavior are preserved. Removed mail-pane-resizers.css from the project and Nuxt imports.
- Moved finite shared entrance motion, focus styles and mobile control sizing into the Tailwind theme/utility and component classes. Removed release-polish.css and its import, rather than leaving an unused legacy file.
- Removed redundant external Vue transitions around Nuxt UI modal roots; UModal owns settings presentation. The previous wrapper generated a non-element-root animation warning.
- Removed the empty MailSentFlight style-module placeholder; its animation is already defined in the theme.
- Added compilation and generated-CSS tests for folder layout, responsive pane geometry, selection semantics and modal ownership.
- Authenticated browser checks performed against the local server: calendar month/week/day navigation, contacts, mail folder drawer, folder manager, settings navigation, and Escape dismissal. Mobile 390px, tablet 768px and notebook 1366px were inspected. Light theme and saved reduced-motion preference were tested with user permission; no test messages were sent or deleted and no folders were changed.
- Final validation: 274 tests passed, 1 skipped (missing PST fixture); typecheck and production build passed. Local GET / returned HTTP 200 and /api/health/ready returned {"ok":true}.
- User preferences were restored to dark theme and reducedMotion=false after the authorized tests; viewport override was reset. Fresh modal open/close inspection produced no new browser warnings/errors. Visual evidence: .codex-ui-migration-20261103.png.

### Still not complete

Legacy main/mail/composer/signature/mobile styles are still imported. Optional files/chat/PST components still need migration. These are real remaining dependencies, not completed work. Full migration must not be reported as finished merely because the active controls compile or this batch passes tests.

End-to-end mail/calendar/contact writes and all responsive/theme combinations have not been homologated in this batch. Browser inspection is not approval of writes against real mailbox data.

## Reader and editor chrome batch, 2026-11-03

- Retired mail-reader.css and its Nuxt import. Reading-surface spacing, sender, reply actions and attachment cards now declare their Tailwind layout in the application template. Existing narrower mobile and tablet spacing is explicit.
- Migrated MailRichEditor toolbar, link/image controls, hint and container layout to Tailwind. Removed their obsolete global selectors from mail-composer.css. Toolbar buttons have a minimum 44px height/width; URL fields retain 16px mobile text.
- Kept .rich-content .tiptap document formatting in place: editable tables, signatures, quotes and sender-authored iframe content are not application controls and must retain their isolation.
- Did not change message action handlers, attachment preview/download guards, image privacy settings, request IDs or write routes.
- Validation: 281 tests passed, 1 skipped (missing PST fixture); typecheck and production build passed. Local readiness returned {"ok":true}.
- Authenticated browser: existing opened message inspected at desktop and 390px; reading pane had no horizontal overflow. Empty editor opened and closed without typing, sending, or saving. Toolbar controls measured at least 44x44px, no horizontal toolbar overflow at 390px, URL input font 16px. Viewport reset afterward. Tablet document width also stayed within 768px.
- No attachment was present in the opened message: attachment grid CSS and action guards were checked automatically, not validated against a live attachment in this batch. No new theme-preference changes, mailbox writes, push or deployment.
- Remaining: composer shell and document-style separation, signatures, shell/navigation/mobile styles and optional modules. Full migration remains incomplete.

## Local review, 2026-10-30

- Local server and existing local database started; no production changes.
- Settings navigation now has consistent icons, bounded content and an explicit scrollbar utility rather than repeated scrollbar overrides.
- Switching settings sections returns the new content to the top and uses a short entrance animation.
- Calendar transitions and settings animation follow both the saved reduced-motion preference and the operating system preference.
- Authentication is still required to verify the current changes visually. Automated checks alone do not establish visual acceptance or complete migration.

Do not report 100 percent completion until each gate has current evidence.
