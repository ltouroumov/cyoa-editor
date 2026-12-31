import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
  vi.useRealTimers();
});

const load = () => import('~/composables/editor/useVersionMaintenance');

describe('version maintenance request', () => {
  it('sends each project to one worker', async () => {
    const post = vi.fn();
    const created = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        postMessage = post;
        addEventListener() {}
        constructor() {
          created();
        }
      },
    );
    const { requestVersionMaintenance } = await load();
    requestVersionMaintenance(1);
    requestVersionMaintenance(2);
    expect(created).toHaveBeenCalledTimes(1);
    expect(post.mock.calls).toEqual([[{ projectId: 1 }], [{ projectId: 2 }]]);
  });

  it('does not throw when the worker cannot start', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'Worker',
      class {
        addEventListener() {}
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    const { requestVersionMaintenance } = await load();
    expect(() => requestVersionMaintenance(1)).not.toThrow();
  });

  it('asks for a sweep at once, then every 5 minutes, until stopped', async () => {
    vi.useFakeTimers();
    const post = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        postMessage = post;
        addEventListener() {}
      },
    );
    const { startDeletedSweep } = await load();

    const stop = startDeletedSweep();
    expect(post.mock.calls).toEqual([[{ sweep: true }]]);
    vi.advanceTimersByTime(5 * 60 * 1000 - 1);
    expect(post).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(post).toHaveBeenCalledTimes(2);
    stop();
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('asks for counts without asking for pruning', async () => {
    const post = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        postMessage = post;
        addEventListener() {}
      },
    );
    const { requestVersionCounts } = await load();
    requestVersionCounts(3);
    expect(post.mock.calls).toEqual([[{ count: 3 }]]);
  });
});
