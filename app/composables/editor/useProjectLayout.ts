/** Edits to where pages are shown: navigation, start page and backpack. */
import { clone } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { BACKPACK_VIEW_ID, DefaultProjectContent } from '~/lib/editor/defaults';
import {
  type DropPosition,
  addEntry,
  addTab,
  clearEntryPage,
  findEntry,
  moveEntry,
  moveTab,
  removeEntry,
  removeTab,
  setEntryLabel,
  setEntryPage,
  setTabLabel,
  withBackpackWidth,
} from '~/lib/editor/pages';
import { createObject, insertChild } from '~/lib/editor/tree';
import type {
  BackpackTab,
  NavigationEntry,
  ProjectConfig,
} from '~/lib/types/v2';
import { createId } from '~/lib/types/v2/id';
import { ObjectType } from '~/lib/types/v2/objects/base';
import type { PageObject, PageType } from '~/lib/types/v2/objects/page';

export function useProjectLayout() {
  const editorStore = useEditorStore();
  const projectStore = useProjectStore();

  /** Runs an edit, unless this tab may only read. */
  function write(edit: (config: ProjectConfig) => ProjectConfig) {
    if (editorStore.readOnly) return;
    const config = edit(projectStore.config);
    // A refused edit gives back what it got, and is nothing to save.
    if (config === projectStore.config) return;
    projectStore.config = config;
    projectStore.markDirty();
  }

  const navigation = (
    edit: (entries: NavigationEntry[]) => NavigationEntry[],
  ) =>
    write((config) => {
      const entries = edit(config.pages.navigation);
      return entries === config.pages.navigation
        ? config
        : { ...config, pages: { ...config.pages, navigation: entries } };
    });

  const tabs = (edit: (tabs: BackpackTab[]) => BackpackTab[]) =>
    write((config) => {
      const next = edit(config.backpack.tabs);
      return next === config.backpack.tabs
        ? config
        : { ...config, backpack: { ...config.backpack, tabs: next } };
    });

  const isPageOfType = (id: string, pageType: PageType): boolean =>
    projectStore.get(id, ObjectType.page)?.pageType === pageType;

  function createPage(pageType: PageType): string {
    const id = createId(ObjectType.page);
    const page = createObject(ObjectType.page, id) as PageObject;
    projectStore.objects.set(id, { ...page, pageType });
    insertChild(projectStore.children, '@root', id);
    return id;
  }

  /** A row listing the selected choices, as on the default backpack page. */
  function createBackpackView(pageId: string) {
    const id = createId(ObjectType.row);
    const view = clone(DefaultProjectContent.objects[BACKPACK_VIEW_ID]!);
    projectStore.objects.set(id, { ...view, id });
    projectStore.children.set(id, []);
    insertChild(projectStore.children, pageId, id);
  }

  return {
    addNavigationPage: () =>
      navigation((entries) =>
        addEntry(entries, { id: createId(), page: createPage('main') }),
      ),
    addHeading: (label: string) =>
      navigation((entries) => addEntry(entries, { id: createId(), label })),
    addToNavigation(pageId: string) {
      if (!isPageOfType(pageId, 'main')) return;
      navigation((entries) =>
        addEntry(entries, { id: createId(), page: pageId }),
      );
    },
    setEntryLabel: (id: string, label: string) =>
      navigation((entries) => setEntryLabel(entries, id, label)),
    setEntryPage(id: string, pageId: string) {
      if (!isPageOfType(pageId, 'main')) return;
      navigation((entries) => setEntryPage(entries, id, pageId));
    },
    clearEntryPage: (id: string) =>
      navigation((entries) => {
        const pageId = findEntry(entries, id)?.page;
        if (pageId === undefined) return entries;
        const name = projectStore.get(pageId, ObjectType.page)?.name;
        return clearEntryPage(entries, id, name ?? '');
      }),
    removeEntry: (id: string) =>
      navigation((entries) => removeEntry(entries, id)),
    moveEntry: (dragId: string, dropId: string, position: DropPosition) =>
      navigation((entries) => moveEntry(entries, dragId, dropId, position)),
    setStartPage(pageId: string) {
      if (!isPageOfType(pageId, 'main')) return;
      write((config) => ({
        ...config,
        pages: { ...config.pages, start: pageId },
      }));
    },
    addSpecialPage() {
      if (editorStore.readOnly) return;
      createPage('special');
      projectStore.markDirty();
    },
    addBackpackTab: () =>
      tabs((current) => {
        const pageId = createPage('backpack');
        createBackpackView(pageId);
        return addTab(current, pageId);
      }),
    addAsTab(pageId: string) {
      if (!isPageOfType(pageId, 'backpack')) return;
      tabs((current) => addTab(current, pageId));
    },
    removeTab: (pageId: string) =>
      tabs((current) => removeTab(current, pageId)),
    moveTab: (dragPageId: string, dropPageId: string, position: DropPosition) =>
      tabs((current) => moveTab(current, dragPageId, dropPageId, position)),
    setTabLabel: (pageId: string, label: string) =>
      tabs((current) => setTabLabel(current, pageId, label)),
    setBackpackWidth: (width: number | null | undefined) =>
      write((config) => {
        const backpack = withBackpackWidth(config.backpack, width);
        return backpack === config.backpack ? config : { ...config, backpack };
      }),
  };
}
