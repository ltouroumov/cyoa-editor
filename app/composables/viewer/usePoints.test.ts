import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import type { ProjectFile, ProjectStore } from '~/lib/types/v1';

// The project store relies on Nuxt auto-imports.
vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

// Counts how often the totals are computed: each pass reads the scores once.
const scores = vi.fn(() => [{ id: 'p', value: '3', requireds: [] }]);

const project = {
  data: {
    rows: [
      {
        id: 'r1',
        requireds: [],
        objects: [
          {
            id: 'a',
            requireds: [],
            addons: [],
            get scores() {
              return scores();
            },
          },
        ],
      },
    ],
    pointTypes: [{ id: 'p', startingSum: 10, activatedId: '' }],
    groups: [],
  },
} as unknown as ProjectFile;

describe('usePoints', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useViewerProjectStore().store = {
      status: 'loaded',
      file: project,
    } as ProjectStore;
  });

  // Every choice, score and requirement calls usePoints(), so a computation per
  // caller makes a single toggle cost (components × selections).
  it('computes the totals once, however many callers read them', () => {
    const store = useViewerProjectStore();
    const callers = [usePoints(), usePoints(), usePoints()];
    store.selected = { a: 1 };

    scores.mockClear();
    const totals = callers.map((caller) => caller.points.value);

    expect(totals).toEqual([{ p: 7 }, { p: 7 }, { p: 7 }]);
    expect(scores).toHaveBeenCalledTimes(1);
  });

  it('follows selection changes', () => {
    const store = useViewerProjectStore();
    const { points } = usePoints();

    expect(points.value).toEqual({ p: 10 });
    store.selected = { a: 2 };
    expect(points.value).toEqual({ p: 4 });
  });
});
