/** Where pages are used in a project: navigation, backpack and start page. */
import type { NavigationEntry, ProjectConfig } from '~/lib/types/v2';

export type PageUse = 'navigation' | 'backpack' | 'start';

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
