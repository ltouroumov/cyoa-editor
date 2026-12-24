import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useBuildLibrary } from '~/composables/viewer/useBuildLibrary';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

const builds = new Map<number, any>();
vi.mock('~/composables/shared/useDexie', () => ({
  useDexie: () => ({
    viewer_builds: {
      get: async (id: number) => builds.get(id),
      put: async (build: any) => builds.set(build.id, build),
      add: async (build: any) => {
        builds.set(7, build);
        return 7;
      },
    },
  }),
}));

describe('useBuildLibrary', () => {
  let store: ReturnType<typeof useViewerProjectStore>;

  beforeEach(() => {
    builds.clear();
    setActivePinia(createPinia());
    store = useViewerProjectStore();
    store.store = { status: 'loaded', file: makeProject(), local: false };
  });

  it('saves the selection grouped by backpack row', async () => {
    store.setSelected({ a: 1, m: 2 }, true, true);

    const build = await useBuildLibrary().saveBuild('mine');

    expect(build.id).toBe(7);
    expect(build.project).toEqual({
      projectId: 'fixture',
      name: 'Fixture',
      hash: 'hash',
    });
    expect(build.groups).toEqual([
      {
        rowId: 'bp',
        title: 'Result',
        items: [
          { objId: 'a', title: 'A', count: 1, groupId: 'g' },
          { objId: 'm', title: 'M', count: 2, groupId: 'g' },
        ],
      },
    ]);
  });

  it('loads a build from its grouped items', () => {
    useBuildLibrary().loadBuild({
      groups: [
        {
          rowId: 'r1',
          title: '',
          items: [
            { objId: 'a', count: 1, title: 'A' },
            { objId: 'gone', count: 1, title: 'Gone' },
          ],
        },
      ],
    } as any);

    expect(store.selected).toEqual({ a: 1 });
    expect(store.buildModified).toBe(false);
  });

  it('keeps the newer build when importing', async () => {
    const build = (updatedAt: string) =>
      ({ id: 1, createdAt: '2026-01-01', updatedAt }) as any;
    builds.set(1, build('2026-02-01'));
    const { importBuilds } = useBuildLibrary();

    expect(await importBuilds([build('2026-01-15')])).toEqual({
      imported: 0,
      skipped: 1,
    });
    expect(await importBuilds([build('2026-03-01')])).toEqual({
      imported: 1,
      skipped: 0,
    });
  });
});
