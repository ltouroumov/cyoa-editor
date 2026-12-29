# PWA Update Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stop the PWA reloading by itself; show an "Update available" button in the viewer's top bar instead.

**Architecture:** `registerType: 'prompt'` keeps a new service worker waiting. A small viewer component reads `$pwa.needRefresh` and, on click, asks for confirmation if there are unsaved choices. The activate-and-reload logic is plain TypeScript in `app/lib/viewer`.

**Tech Stack:** Nuxt 4, `@vite-pwa/nuxt` 2.0.5, PrimeVue 4, Vitest (node environment).

**Spec:** `docs/superpowers/specs/2026-12-29-pwa-update-button-design.md`

## Global Constraints

- The page never reloads unless the player clicks (except another tab of the app applying the update).
- Tooltip and accessible label: exactly `Update available`.
- Viewer only: nothing under `components/editor`, `composables/editor` or `lib/editor` changes.
- Logic goes in `app/lib`; components only wrap it. `lib` never imports from `composables`.
- The hourly update check (`periodicSyncForUpdates: 3600`) stays.

## Review Focus

- A tab opened before any service worker controlled it (first visit, hard refresh): the library does not reload it after activation, so clicking must still reload. Task 1.
- No worker waiting any more (another tab already applied it): clicking reloads. Task 1.
- Activation fails: the unsaved-choices guard comes back on. Task 1.
- Cancelling the confirmation changes nothing, and the unload guard stays on. Task 2, by hand.
- No service worker at all (`$pwa` undefined, unsupported browser): no button, no error. Task 2.

---

### Task 1: Update logic

**Files:**
- Create: `app/lib/viewer/appUpdate.ts`
- Test: `app/lib/viewer/appUpdate.test.ts`

**Interfaces:**
- Produces:
  - `interface WaitingWorker { readonly state: string; addEventListener(type: 'statechange', listener: () => void): void }`
  - `interface UpdateEnv { getWaitingWorker(): Promise<WaitingWorker | null | undefined>; skipWaiting(): Promise<void>; reload(): void }`
  - `applyUpdate(env: UpdateEnv, options: { discardUnsaved: boolean }): Promise<void>`
  - `shouldWarnOnUnload(buildModified: boolean): boolean`

- [ ] **Step 1: Write the failing tests**

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

let lib: typeof import('~/lib/viewer/appUpdate');

beforeEach(async () => {
  vi.resetModules();
  lib = await import('~/lib/viewer/appUpdate');
});

function fakeWorker() {
  let listener = () => {};
  const worker = {
    state: 'installed',
    addEventListener: (_type: 'statechange', l: () => void) => {
      listener = l;
    },
  };
  const moveTo = (state: string) => {
    worker.state = state;
    listener();
  };
  return { worker, moveTo };
}

function fakeEnv(worker?: ReturnType<typeof fakeWorker>['worker']) {
  return {
    getWaitingWorker: vi.fn(async () => worker),
    skipWaiting: vi.fn(async () => {}),
    reload: vi.fn(),
  };
}

describe('applyUpdate', () => {
  it('reloads once the waiting worker is activated, not before', async () => {
    const { worker, moveTo } = fakeWorker();
    const env = fakeEnv(worker);

    await lib.applyUpdate(env, { discardUnsaved: false });
    expect(env.skipWaiting).toHaveBeenCalledOnce();
    moveTo('activating');
    expect(env.reload).not.toHaveBeenCalled();
    moveTo('activated');
    expect(env.reload).toHaveBeenCalledOnce();
  });

  it('reloads directly when no worker is waiting', async () => {
    const env = fakeEnv(undefined);

    await lib.applyUpdate(env, { discardUnsaved: false });
    expect(env.reload).toHaveBeenCalledOnce();
    expect(env.skipWaiting).not.toHaveBeenCalled();
  });
});

describe('shouldWarnOnUnload', () => {
  it('follows buildModified by default', () => {
    expect(lib.shouldWarnOnUnload(true)).toBe(true);
    expect(lib.shouldWarnOnUnload(false)).toBe(false);
  });

  it('is off once the player accepted losing unsaved choices', async () => {
    await lib.applyUpdate(fakeEnv(), { discardUnsaved: true });
    expect(lib.shouldWarnOnUnload(true)).toBe(false);
  });

  it('stays on when nothing was discarded', async () => {
    await lib.applyUpdate(fakeEnv(), { discardUnsaved: false });
    expect(lib.shouldWarnOnUnload(true)).toBe(true);
  });

  it('comes back on when activation fails', async () => {
    const env = fakeEnv(fakeWorker().worker);
    env.skipWaiting.mockRejectedValue(new Error('nope'));

    await expect(
      lib.applyUpdate(env, { discardUnsaved: true }),
    ).rejects.toThrow('nope');
    expect(lib.shouldWarnOnUnload(true)).toBe(true);
  });
});
```

- [ ] **Step 2: Run them**

Run: `yarn test app/lib/viewer/appUpdate.test.ts`
Expected: FAIL, cannot resolve `~/lib/viewer/appUpdate`

- [ ] **Step 3: Implement the interfaces above in `app/lib/viewer/appUpdate.ts`**

The accepted-loss flag is module state. Attach the `statechange` listener before calling `skipWaiting()`. Comment why the reload is done here: the library skips it on tabs that had no controller when they registered.

- [ ] **Step 4: Run the tests again**

Expected: 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/viewer/appUpdate.ts app/lib/viewer/appUpdate.test.ts
git commit -m "feat(viewer): add app update logic"
```

### Task 2: Button, unload guard and config

**Files:**
- Create: `app/components/viewer/menu/UpdateButton.vue`
- Modify: `app/components/viewer/ViewMenuBar.vue` (the `start` slot)
- Modify: `app/pages/index.vue` (the `beforeunload` handler)
- Modify: `nuxt.config.ts` (`pwa.registerType`)

**Interfaces:**
- Consumes: `applyUpdate`, `shouldWarnOnUnload`, `UpdateEnv` from Task 1; `buildModified` from `useViewerProjectRefs()`; `useNuxtApp().$pwa` (`needRefresh`, `updateServiceWorker()`).

- [ ] **Step 1: Set `registerType: 'prompt'` in `nuxt.config.ts`**

- [ ] **Step 2: In `app/pages/index.vue`, make the `beforeunload` handler use `shouldWarnOnUnload(buildModified.value)`**

- [ ] **Step 3: Create `UpdateButton.vue`**

- Root is a PrimeVue `Button`, `v-if="$pwa?.needRefresh"`, `variant="text"`, `severity="primary"`, `icon="iconify solar--refresh-circle-bold-duotone"`, `title` and `aria-label` `Update available`. `dt` and `pt` fall through from the bar.
- `UpdateEnv`: waiting worker is `(await navigator.serviceWorker.getRegistration())?.waiting`; `skipWaiting` is `$pwa.updateServiceWorker()`; `reload` is `window.location.reload()`.
- Click with `buildModified` false: `applyUpdate(env, { discardUnsaved: false })`.
- Click with `buildModified` true: `useConfirm().require` with `target: $event.currentTarget`, `group: 'popup'`, message `Updating reloads the page and your unsaved choices will be lost.`, accept `Update`, reject `Cancel` (props styled as in `updateCurrentBuild`); accept calls `applyUpdate(env, { discardUnsaved: true })`.

- [ ] **Step 4: In `ViewMenuBar.vue`, add `<UpdateButton :dt="MenuButtonDT" :pt="MenuButtonPT" />` after the hamburger button**

- [ ] **Step 5: Check the whole project**

Run: `yarn test && yarn lint && yarn check && yarn build`
Expected: all succeed

- [ ] **Step 6: Verify in a browser**

Run `NUXT_APP_BASE_URL=/ yarn build && NUXT_APP_BASE_URL=/ yarn preview`, open the app and load a project. Then change some visible text, rebuild, restart the preview, and in the open tab run `(await navigator.serviceWorker.getRegistration()).update()`. Expected:
- the icon appears next to the hamburger, with no reload;
- with unsaved choices: click asks; Cancel keeps the page and a manual refresh still warns; Update reloads with no browser popup and shows the new text;
- with no unsaved choices (repeat with another change): click reloads at once;
- on a tab's very first visit, the click reloads too.

Revert the temporary text change.

- [ ] **Step 7: Commit**

```bash
git add nuxt.config.ts app/pages/index.vue app/components/viewer
git commit -m "feat(viewer): let the player choose when to apply an update"
```
