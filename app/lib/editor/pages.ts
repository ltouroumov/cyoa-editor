/** Where pages are used in a project: navigation, backpack and start page. */
import type {
  BackpackTab,
  NavigationEntry,
  ProjectBackpack,
  ProjectConfig,
} from '~/lib/types/v2';
import type {
  AnyObject,
  ChildObject,
  PageObject,
} from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import type { PageType } from '~/lib/types/v2/objects/page';

export type PageUse = 'navigation' | 'backpack' | 'start';
/** Before, into or after the entry dropped on: PrimeVue's values. */
export type DropPosition = -1 | 0 | 1;

/** The pages the navigation points to, depth first. */
export function navigationPageIds(navigation: NavigationEntry[]): string[] {
  return navigation.flatMap((entry) => [
    ...(entry.page === undefined ? [] : [entry.page]),
    ...navigationPageIds(entry.children ?? []),
  ]);
}

export function pageUses(config: ProjectConfig, pageId: string): PageUse[] {
  const uses: PageUse[] = [];
  if (navigationPageIds(config.pages.navigation).includes(pageId)) {
    uses.push('navigation');
  }
  if (config.backpack.tabs.some((tab) => tab.page === pageId)) {
    uses.push('backpack');
  }
  if (config.pages.start === pageId) uses.push('start');
  return uses;
}

export function pagesOfType(
  objects: Map<string, AnyObject>,
  root: ChildObject[],
  pageType: PageType,
): PageObject[] {
  return root.flatMap(({ id }) => {
    const object = objects.get(id);
    return object?.type === ObjectType.page && object.pageType === pageType
      ? [object]
      : [];
  });
}

/** What a navigation entry or backpack tab is shown as; never blank. */
export const entryTitle = (
  entry: { id?: string; label?: string; page?: string },
  pageName: string | undefined,
): string =>
  entry.label?.trim() || pageName?.trim() || entry.page || 'Untitled';

export function findEntry(
  navigation: NavigationEntry[],
  id: string,
): NavigationEntry | undefined {
  for (const entry of navigation) {
    const found = entry.id === id ? entry : findEntry(entry.children ?? [], id);
    if (found) return found;
  }
  return undefined;
}

const withChildren = (
  entry: NavigationEntry,
  children: NavigationEntry[],
): NavigationEntry => {
  const { children: _, ...rest } = entry;
  return children.length > 0 ? { ...rest, children } : rest;
};

/** Replaces the entry `id`, at any depth, with what `replace` gives for it. */
function replaceEntry(
  navigation: NavigationEntry[],
  id: string,
  replace: (entry: NavigationEntry) => NavigationEntry[],
): NavigationEntry[] {
  return navigation.flatMap((entry) => {
    if (entry.id === id) return replace(entry);
    if (!entry.children) return [entry];
    return [withChildren(entry, replaceEntry(entry.children, id, replace))];
  });
}

const withLabel = <T extends { label?: string }>(
  target: T,
  label: string,
): T => {
  const { label: _, ...rest } = target;
  const trimmed = label.trim();
  return (trimmed ? { ...rest, label: trimmed } : rest) as T;
};

export function addEntry(
  navigation: NavigationEntry[],
  entry: NavigationEntry,
): NavigationEntry[] {
  const added = withLabel(entry, entry.label ?? '');
  if (added.page === undefined && added.label === undefined) return navigation;
  if (
    added.page !== undefined &&
    navigationPageIds(navigation).includes(added.page)
  ) {
    return navigation;
  }
  return [...navigation, added];
}

export function setEntryLabel(
  navigation: NavigationEntry[],
  id: string,
  label: string,
): NavigationEntry[] {
  const entry = findEntry(navigation, id);
  // A heading has no page name to fall back to.
  if (!entry || (!label.trim() && entry.page === undefined)) return navigation;
  return replaceEntry(navigation, id, (found) => [withLabel(found, label)]);
}

export function setEntryPage(
  navigation: NavigationEntry[],
  id: string,
  pageId: string,
): NavigationEntry[] {
  if (navigationPageIds(navigation).includes(pageId)) return navigation;
  return replaceEntry(navigation, id, (entry) => [{ ...entry, page: pageId }]);
}

export function clearEntryPage(
  navigation: NavigationEntry[],
  id: string,
  pageName: string,
): NavigationEntry[] {
  return replaceEntry(navigation, id, ({ page, ...entry }) => [
    { ...entry, label: entryTitle({ ...entry, page }, pageName) },
  ]);
}

export function removeEntry(
  navigation: NavigationEntry[],
  id: string,
): NavigationEntry[] {
  return replaceEntry(navigation, id, (entry) => entry.children ?? []);
}

export function moveEntry(
  navigation: NavigationEntry[],
  dragId: string,
  dropId: string,
  position: DropPosition,
): NavigationEntry[] {
  const dragged = findEntry(navigation, dragId);
  // Dropped onto itself or inside itself, it would be lost.
  if (!dragged || findEntry([dragged], dropId)) return navigation;
  if (!findEntry(navigation, dropId)) return navigation;

  const without = replaceEntry(navigation, dragId, () => []);
  return replaceEntry(without, dropId, (target) => {
    if (position === 0) {
      return [withChildren(target, [...(target.children ?? []), dragged])];
    }
    return position < 0 ? [dragged, target] : [target, dragged];
  });
}

export function addTab(tabs: BackpackTab[], pageId: string): BackpackTab[] {
  return tabs.some((tab) => tab.page === pageId)
    ? tabs
    : [...tabs, { page: pageId }];
}

export function removeTab(tabs: BackpackTab[], pageId: string): BackpackTab[] {
  return tabs.length > 1 ? tabs.filter((tab) => tab.page !== pageId) : tabs;
}

export function moveTab(
  tabs: BackpackTab[],
  dragPageId: string,
  dropPageId: string,
  position: DropPosition,
): BackpackTab[] {
  const dragged = tabs.find((tab) => tab.page === dragPageId);
  if (!dragged || dragPageId === dropPageId) return tabs;

  const others = tabs.filter((tab) => tab !== dragged);
  const index = others.findIndex((tab) => tab.page === dropPageId);
  if (index < 0) return tabs;
  return others.toSpliced(position < 0 ? index : index + 1, 0, dragged);
}

export function setTabLabel(
  tabs: BackpackTab[],
  pageId: string,
  label: string,
): BackpackTab[] {
  return tabs.map((tab) => (tab.page === pageId ? withLabel(tab, label) : tab));
}

export function withBackpackWidth(
  backpack: ProjectBackpack,
  width: number | null | undefined,
): ProjectBackpack {
  const next = width && width > 0 ? width : undefined;
  if (next === backpack.width) return backpack;

  const { width: _, ...rest } = backpack;
  return next === undefined ? rest : { ...rest, width: next };
}
