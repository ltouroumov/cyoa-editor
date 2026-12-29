# PWA update button (viewer)

## Intent
The PWA reloads the page by itself when a new version is deployed, often while a
player is working on a build. The "are you sure" popup prevents lost work, but
the interruption is annoying. Players should decide when to update.

## Goals
- The page never reloads unless the player clicks.
- When a new version is waiting, the viewer shows an "Update available" icon next
  to the hamburger button.

## Non-goals
- No update button in the editor (unfinished, no users). It picks up new versions
  once all tabs of the app are closed.
- No pushing players onto the latest version; staying on an old one is fine.

## Approaches
1. **Wait for the player (chosen).** `registerType: 'prompt'` plus a button.
   Never reloads unasked; players who ignore it stay old until all tabs close.
2. Same, but auto-update when nothing is unsaved. More players stay current, but
   the page can still reload under someone who is reading.
3. Keep `'autoUpdate'` and block the reload. The old page can fail to load files
   the update removed, and needs custom code.

Chosen: 1, because it addresses the annoyance directly.

## Design
- `nuxt.config.ts`: `registerType: 'prompt'`. The hourly update check stays.
- New viewer component for the button, in the `start` slot of
  `ViewMenuBar.vue`, shown only when `$pwa.needRefresh` is true (`$pwa` may be
  undefined). Icon-only, styled like the other bar buttons, highlighted, with
  "Update available" as tooltip and accessible label.
- Click with no unsaved choices (`buildModified` false): update and reload.
- Click with unsaved choices: a `ConfirmPopup` (group `popup`) warns that they
  will be lost. Cancel does nothing. Confirm updates and reloads, and the
  `beforeunload` guard in `app/pages/index.vue` is skipped so the browser does
  not ask a second time.
- Other open tabs may reload when one tab updates. They keep their guard. If such
  a tab cancels the reload, no worker is waiting any more, so its button must
  reload the page directly instead of calling `updateServiceWorker()`.
- Logic goes in `app/lib/viewer`, with tests; the component only wires it.

## Verification
Unit tests for the click decision. Then by hand on a production build and
preview: deploy a change, check that the icon appears without a reload, and try
both click paths.

One-time effect: tabs still running the current version will not reload when this
ships and have no button yet; they get it after all tabs are closed.
