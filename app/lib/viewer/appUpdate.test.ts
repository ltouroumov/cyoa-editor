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

  it('comes back on when the new worker is discarded', async () => {
    const { worker, moveTo } = fakeWorker();
    await lib.applyUpdate(fakeEnv(worker), { discardUnsaved: true });
    moveTo('redundant');
    expect(lib.shouldWarnOnUnload(true)).toBe(true);
  });

  it('comes back on when activation never happens', async () => {
    vi.useFakeTimers();
    await lib.applyUpdate(fakeEnv(fakeWorker().worker), {
      discardUnsaved: true,
    });
    expect(lib.shouldWarnOnUnload(true)).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(lib.shouldWarnOnUnload(true)).toBe(true);
    vi.useRealTimers();
  });
});
