import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { computePointTotals } from '~/lib/viewer/points/totals';
import { makeCounterProject } from '~/lib/viewer/testing/counterProject';

vi.spyOn(console, 'log').mockImplementation(() => {});

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

const load = (options?: { start?: number; min?: string }) => {
  setActivePinia(createPinia());
  const store = useViewerProjectStore();
  store.store = {
    status: 'loaded',
    file: makeCounterProject(options),
    local: false,
  };
  const count = () =>
    computePointTotals(store.lookup, store.selected, store.buttons).c;
  return { store, count };
};

describe('adding and removing counter picks', () => {
  let store: ReturnType<typeof useViewerProjectStore>;
  let count: () => number;

  beforeEach(() => {
    ({ store, count } = load());
  });

  it('shares the limit between choices of one point type', () => {
    for (let i = 0; i < 3; i++) store.incSelected('x');
    store.incSelected('y');
    expect(store.selected).toEqual({ x: 3 });
  });

  it('clamps a jump to the limit', () => {
    store.incSelected('x');
    store.incSelected('x', 5);
    expect(store.selected).toEqual({ x: 3 });
  });

  it('removes the last pick', () => {
    store.incSelected('x');
    store.decSelected('x');
    expect(store.selected).toEqual({});
    expect(count()).toBe(0);
  });

  it('counts the starting sum towards the limit', () => {
    ({ store, count } = load({ start: 2 }));
    store.incSelected('x');
    expect(count()).toBe(3);
    store.incSelected('y');
    expect(store.selected).toEqual({ x: 1 });
  });

  it('does not go below the minimum', () => {
    ({ store } = load({ min: '1' }));
    store.incSelected('x');
    store.decSelected('x');
    expect(store.selected).toEqual({ x: 1 });
  });
});
