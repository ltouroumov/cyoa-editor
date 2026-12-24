import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

// The project store relies on Nuxt auto-imports.
vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

describe('useViewerProjectStore selection', () => {
  let store: ReturnType<typeof useViewerProjectStore>;
  const select = (id: string, on = true) => store.setSelected(id, on);

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useViewerProjectStore();
    store.store = { status: 'loaded', file: makeProject(), local: false };
  });

  it('selects and deselects', () => {
    select('a');
    expect(store.selected).toEqual({ a: 1 });
    expect(store.buildModified).toBe(true);
    select('a', false);
    expect(store.selected).toEqual({});
  });

  it('drops choices whose requirement is lost', () => {
    select('a');
    select('e');
    expect(store.selected).toEqual({ a: 1, e: 1 });
    select('a', false);
    expect(store.selected).toEqual({});
  });

  it('replaces the oldest choice at the row limit', () => {
    select('c');
    select('d');
    expect(store.selected).toEqual({ d: 1 });
  });

  it('activates and releases linked choices', () => {
    select('f');
    expect(store.selected).toEqual({ f: 1, b: 1 });
    select('f', false);
    expect(store.selected).toEqual({});
  });

  it('deactivates other choices', () => {
    select('a');
    select('g');
    expect(store.selected).toEqual({ g: 1 });
  });

  it('clears everything on a cleaning choice', () => {
    select('a');
    select('k');
    expect(store.selected).toEqual({ k: 1 });
  });

  it('blocks a single select below zero but not a bulk one', () => {
    select('h');
    expect(store.selected).toEqual({});
    store.setSelected({ h: 1 }, true);
    expect(store.selected).toEqual({ h: 1 });
  });

  it('keeps multi-select amounts within bounds', () => {
    for (let i = 0; i < 5; i++) store.incSelected('m');
    expect(store.selected).toEqual({ m: 3 });
    for (let i = 0; i < 3; i++) store.decSelected('m');
    expect(store.selected).toEqual({});
  });

  it('ignores unknown ids in a bulk selection', () => {
    store.setSelected({ a: 1, zzz: 1 }, true, true);
    expect(store.selected).toEqual({ a: 1 });
  });

  it('uses the new project after a switch', () => {
    const { points } = usePoints();
    select('m');
    expect(points.value.p).toBe(9);

    const next = makeProject();
    next.data.pointTypes[0].startingSum = 100;
    store.store = { status: 'loaded', file: next, local: false };

    expect(points.value.p).toBe(99);
    expect(store.getPointType('p').startingSum).toBe(100);
  });
});
