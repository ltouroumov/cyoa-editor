import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import type { ProjectRow } from '~/lib/types/v1';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

// The project store relies on Nuxt auto-imports.
vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

// The fixture plus a variable `v1`, a choice needing it and two button rows.
const withButtons = () => {
  const file = makeProject();
  const needsV1 = { type: 'id', required: true, reqId: 'v1', requireds: [] };
  const extra = [
    {
      id: 'r3',
      objects: [
        { id: 'n', requireds: [needsV1], scores: [], addons: [], groups: [] },
      ],
    },
    {
      id: 'vb',
      isButtonRow: true,
      buttonId: 'v1',
      buttonType: true,
      objects: [],
    },
    {
      id: 'pb',
      isButtonRow: true,
      buttonTypeRadio: 'sumaddon',
      btnPointAddon: true,
      pointTypeRandom: 'p',
      objects: [],
    },
  ].map((row) => ({
    requireds: [],
    resultGroupId: '',
    allowedChoices: 0,
    ...row,
  }));
  file.data.rows.push(...(extra as unknown as ProjectRow[]));
  return file;
};

const on = { variables: ['v1'], amounts: {} };

describe('useViewerProjectStore selection', () => {
  let store: ReturnType<typeof useViewerProjectStore>;
  const select = (id: string, on = true) => store.setSelected(id, on);

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useViewerProjectStore();
    store.store = { status: 'loaded', file: withButtons(), local: false };
  });

  it('marks the build modified when only an amount changes', () => {
    select('m');
    store.buildModified = false;
    store.incSelected('m');
    expect(store.selected.m).toBe(2);
    expect(store.buildModified).toBe(true);

    store.buildModified = false;
    store.decSelected('m');
    expect(store.selected.m).toBe(1);
    expect(store.buildModified).toBe(true);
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

  it('lets a variable satisfy a requirement and prunes when it goes off', () => {
    select('n');
    expect(store.selected).toEqual({});
    store.setButtons(on);
    select('n');
    expect(store.selected).toEqual({ n: 1 });
    expect(store.activeIds).toEqual(['n', 'v1']);
    store.setButtons({ variables: [], amounts: {} });
    expect(store.selected).toEqual({});
  });

  it('adds rolled amounts to the point total', () => {
    store.setButtons({ variables: [], amounts: { pb: 4 } });
    expect(usePoints().points.value.p).toBe(14);
    expect(store.hasChoices).toBe(true);
    expect(store.buildModified).toBe(true);
  });

  it('resets variables and amounts on a cleaning choice', () => {
    store.setButtons({ variables: ['v1'], amounts: { pb: 4 } });
    select('k');
    expect([store.variables, store.amounts]).toEqual([[], {}]);
  });

  it('loads a selection together with its variables', () => {
    store.loadSelection(
      { n: 1 },
      { variables: ['v1', 'nope'], amounts: { pb: 2, vb: 9, gone: 1 } },
    );
    expect(store.selected).toEqual({ n: 1 });
    expect([store.variables, store.amounts]).toEqual([['v1'], { pb: 2 }]);
    store.loadSelection({ a: 1 });
    expect([store.variables, store.amounts]).toEqual([[], {}]);
  });

  it('clears choices, variables and amounts', () => {
    store.setButtons({ variables: ['v1'], amounts: { pb: 4 } });
    store.clearChoices();
    expect(store.hasChoices).toBe(false);
  });

  it('turns variables off when the project is unloaded', () => {
    store.setButtons(on);
    store.unloadProject();
    expect(store.variables).toEqual([]);
  });
});
