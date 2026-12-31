import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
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
});
