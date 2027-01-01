import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectLayout } from '~/composables/editor/useProjectLayout';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { validateProject } from '~/lib/import/validate';

beforeAll(() => {
  for (const name of ['ref', 'computed'] as const) {
    vi.stubGlobal(name, vue[name]);
  }
});

const setup = () => {
  setActivePinia(createPinia());
  const store = useProjectStore();
  store.clearData();
  return {
    store,
    editor: useEditorStore(),
    layout: useProjectLayout(),
    errors: () => validateProject(store.exportData()),
  };
};

describe('useProjectLayout', () => {
  let env: ReturnType<typeof setup>;
  beforeEach(() => {
    env = setup();
  });

  const pageOf = (id: string) => env.store.get(id, 'page' as any) as any;
  const newestPage = () => env.store.getChildren('@root').at(-1)!.id;

  it('adds pages of the type their section holds', () => {
    const { store, layout, errors } = env;
    layout.addNavigationPage();
    const main = newestPage();
    layout.addSpecialPage();
    const special = newestPage();

    expect(pageOf(main).pageType).toBe('main');
    expect(pageOf(special).pageType).toBe('special');
    expect(store.config.pages.navigation.map((e) => e.page)).toEqual([
      '@default',
      main,
    ]);
    expect(errors()).toEqual([]);
    expect(store.changeVersion).toBeGreaterThan(0);
  });

  it('adds a backpack tab whose page lists the choices', () => {
    const { store, layout, errors } = env;
    layout.addBackpackTab();
    const page = newestPage();
    const [row] = store.getChildren(page);

    expect(pageOf(page).pageType).toBe('backpack');
    expect(store.config.backpack.tabs.at(-1)).toEqual({ page });
    expect(store.getObject(row!.id)).toMatchObject({
      type: 'row',
      components: { 'backpack-view': { showScores: true } },
    });
    expect(store.getChildren(row!.id)).toEqual([]);
    expect(errors()).toEqual([]);
  });

  it('places only pages of the fitting type', () => {
    const { store, layout } = env;
    layout.addSpecialPage();
    const special = newestPage();
    const before = store.config;

    layout.addToNavigation(special);
    layout.addToNavigation('@backpack');
    layout.setEntryPage('@default.entry', special);
    layout.setStartPage(special);
    layout.addAsTab(special);

    expect(store.config).toEqual(before);
    // Only the new page is left to save.
    expect(store.changeVersion).toBe(1);
  });

  it('names a heading after the page it loses', () => {
    const { store, layout } = env;
    layout.clearEntryPage('@default.entry');
    expect(store.config.pages.navigation).toEqual([
      { id: '@default.entry', label: 'Default' },
    ]);
  });

  it('has nothing to save when the width field is only left', () => {
    const { store, layout } = env;
    layout.setBackpackWidth(null);
    expect(store.changeVersion).toBe(0);
  });

  it('leaves the shared defaults alone', () => {
    const { layout } = env;
    layout.addHeading('Powers');
    layout.setBackpackWidth(900);
    expect(setup().store.config).toEqual({
      pages: {
        start: '@default',
        navigation: [{ id: '@default.entry', page: '@default' }],
      },
      backpack: { tabs: [{ page: '@backpack' }] },
    });
  });

  it('changes nothing in a read-only tab', () => {
    const { store, editor, layout } = env;
    const before = store.exportData();
    editor.role = 'reader';

    layout.addNavigationPage();
    layout.addHeading('x');
    layout.addSpecialPage();
    layout.addBackpackTab();
    layout.removeEntry('@default.entry');
    layout.setBackpackWidth(900);

    expect(store.exportData()).toEqual(before);
    expect(store.changeVersion).toBe(0);
  });
});
