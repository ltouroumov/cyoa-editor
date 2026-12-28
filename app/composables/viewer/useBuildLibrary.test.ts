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

  it('saves titles with the phrases in effect', async () => {
    const file = makeProject();
    file.data.words = [{ id: '#pet', replaceText: 'cat' }];
    file.data.backpack[0].title = 'Your #pet';
    file.data.rows[0].objects[0].title = 'A <b>#pet</b>';
    store.store = { status: 'loaded', file, local: false };
    store.setSelected({ a: 1 }, true, true);

    const build = await useBuildLibrary().saveBuild('mine');

    expect(build.groups[0].title).toBe('Your cat');
    expect(build.groups[0].items[0].title).toBe('A <b>cat</b>');
  });

  it('keeps the selection order through save and reload', async () => {
    const file = makeProject();
    store.store = { status: 'loaded', file, local: false };
    store.setSelected('b', true);
    store.setSelected('a', true);
    const library = useBuildLibrary();

    const build = await library.saveBuild('mine');
    expect(Object.keys(build.selected!)).toEqual(['b', 'a']);
    store.setSelected({}, true, true);
    library.loadBuild(build);
    expect(Object.keys(store.selected)).toEqual(['b', 'a']);

    store.setSelected('b', false);
    store.setSelected('b', true);
    const updated = await library.updateBuild(build, { $choices: true });
    expect(Object.keys(updated.selected!)).toEqual(['a', 'b']);
  });

  it('keeps the listed order of a build without a selection', () => {
    useBuildLibrary().loadBuild({
      groups: [
        {
          rowId: 'r1',
          title: '',
          items: [
            { objId: 'b', count: 1, title: 'B' },
            { objId: 'a', count: 1, title: 'A' },
          ],
        },
      ],
    } as any);

    expect(Object.keys(store.selected)).toEqual(['b', 'a']);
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

  const withButtons = () => {
    const file = makeProject();
    file.data.variables = [{ id: 'v1' }];
    file.data.rows.push({
      id: 'pb',
      isButtonRow: true,
      buttonTypeRadio: 'sumaddon',
      btnPointAddon: true,
      pointTypeRandom: 'p',
      requireds: [],
      objects: [],
    } as any);
    store.store = { status: 'loaded', file, local: false };
  };
  const buttons = { variables: ['v1'], amounts: { pb: 4 } };

  it('saves and restores variables and rolled points', async () => {
    withButtons();
    store.setButtons(buttons);
    const library = useBuildLibrary();

    const build = await library.saveBuild('mine');
    expect(build).toMatchObject(buttons);
    store.clearChoices();
    library.loadBuild(build);

    expect([store.variables, store.amounts]).toEqual([['v1'], { pb: 4 }]);
  });

  it('turns everything off for a build saved without them', () => {
    withButtons();
    store.setButtons(buttons);

    useBuildLibrary().loadBuild({ groups: [], selected: { a: 1 } } as any);

    expect([store.variables, store.amounts]).toEqual([[], {}]);
  });

  it('updates a build whose only content is a variable', async () => {
    withButtons();
    store.setButtons({ variables: ['v1'], amounts: {} });

    const updated = await useBuildLibrary().updateBuild({ id: 1 } as any, {
      $choices: true,
    });

    expect(updated.variables).toEqual(['v1']);
  });
});
