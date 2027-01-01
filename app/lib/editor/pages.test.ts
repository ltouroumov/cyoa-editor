import { describe, expect, it } from 'vitest';

import {
  addEntry,
  addTab,
  clearEntryPage,
  entryTitle,
  findEntry,
  moveEntry,
  moveTab,
  navigationPageIds,
  pageUses,
  pagesOfType,
  removeEntry,
  removeTab,
  setEntryLabel,
  setEntryPage,
  setTabLabel,
  withBackpackWidth,
} from './pages';

import type { ProjectConfig } from '~/lib/types/v2';
import type { AnyObject } from '~/lib/types/v2/objects';

const config: ProjectConfig = {
  pages: {
    start: 'home',
    navigation: [
      { id: 'e1', page: 'home' },
      { id: 'e2', label: 'Powers', children: [{ id: 'e3', page: 'shard' }] },
    ],
  },
  backpack: { tabs: [{ page: 'bag' }] },
};

describe('where pages are used', () => {
  it('lists the pages of the navigation, sub-levels included', () => {
    expect(navigationPageIds(config.pages.navigation)).toEqual([
      'home',
      'shard',
    ]);
  });

  it.each([
    ['home', ['navigation', 'start']],
    ['shard', ['navigation']],
    ['bag', ['backpack']],
    ['other', []],
  ])('says where %s is used', (id, uses) => {
    expect(pageUses(config, id)).toEqual(uses);
  });
});

const nav = config.pages.navigation;

describe('navigation edits', () => {
  it('falls back to the page name, then the page ID', () => {
    expect(entryTitle({ id: 'e', label: 'L', page: 'p' }, 'N')).toBe('L');
    expect(entryTitle({ id: 'e', page: 'p' }, 'N')).toBe('N');
    expect(entryTitle({ id: 'e', page: 'gone' }, undefined)).toBe('gone');
  });

  it('passes over blank titles, so that no row is empty', () => {
    expect(entryTitle({ page: 'p' }, '')).toBe('p');
    expect(entryTitle({ page: 'p', label: ' ' }, '  ')).toBe('p');
    expect(entryTitle({ label: '' }, undefined)).toBe('Untitled');
  });

  it.each(['', '  '])(
    'names a heading by page ID, the name being %j',
    (name) => {
      expect(findEntry(clearEntryPage(nav, 'e1', name), 'e1')).toEqual({
        id: 'e1',
        label: 'home',
      });
    },
  );

  it('appends an entry, with its label trimmed', () => {
    expect(addEntry(nav, { id: 'x', label: ' New ' }).at(-1)).toEqual({
      id: 'x',
      label: 'New',
    });
  });

  it('refuses a blank heading and a page used twice', () => {
    expect(addEntry(nav, { id: 'x', label: '  ' })).toBe(nav);
    expect(addEntry(nav, { id: 'x', page: 'shard' })).toBe(nav);
    expect(setEntryPage(nav, 'e2', 'home')).toBe(nav);
    expect(setEntryLabel(nav, 'e2', ' ')).toBe(nav);
  });

  it('sets a page on a nested heading, and renames and restores labels', () => {
    expect(findEntry(setEntryPage(nav, 'e3', 'new'), 'e3')).toEqual({
      id: 'e3',
      page: 'new',
    });
    const named = setEntryLabel(nav, 'e1', ' Start ');
    expect(findEntry(named, 'e1')).toEqual({
      id: 'e1',
      page: 'home',
      label: 'Start',
    });
    expect(findEntry(setEntryLabel(named, 'e1', ''), 'e1')).toEqual({
      id: 'e1',
      page: 'home',
    });
  });

  it('keeps a heading named when its page is cleared', () => {
    const cleared = clearEntryPage(nav, 'e1', 'Home');
    expect(findEntry(cleared, 'e1')).toEqual({ id: 'e1', label: 'Home' });
  });

  it('moves sub-entries up when their parent is removed', () => {
    expect(removeEntry(nav, 'e2')).toEqual([
      { id: 'e1', page: 'home' },
      { id: 'e3', page: 'shard' },
    ]);
  });

  it('nests, unnests and reorders', () => {
    expect(moveEntry(nav, 'e1', 'e2', 0)).toEqual([
      {
        id: 'e2',
        label: 'Powers',
        children: [
          { id: 'e3', page: 'shard' },
          { id: 'e1', page: 'home' },
        ],
      },
    ]);
    expect(moveEntry(nav, 'e3', 'e1', -1)).toEqual([
      { id: 'e3', page: 'shard' },
      { id: 'e1', page: 'home' },
      { id: 'e2', label: 'Powers' },
    ]);
    expect(moveEntry(nav, 'e1', 'e3', 1)).toEqual([
      {
        id: 'e2',
        label: 'Powers',
        children: [
          { id: 'e3', page: 'shard' },
          { id: 'e1', page: 'home' },
        ],
      },
    ]);
  });

  it.each([
    ['e2', 'e2'],
    ['e2', 'e3'],
    ['gone', 'e1'],
    ['e1', 'gone'],
  ])('ignores moving %s onto %s', (drag, drop) => {
    expect(moveEntry(nav, drag, drop, 0)).toBe(nav);
  });

  it('keeps the start page after its entry is removed', () => {
    const next = {
      ...config,
      pages: { ...config.pages, navigation: removeEntry(nav, 'e1') },
    };
    expect(pageUses(next, 'home')).toEqual(['start']);
  });

  it('does not mutate what it edits', () => {
    const copy = structuredClone(nav);
    removeEntry(nav, 'e2');
    moveEntry(nav, 'e1', 'e2', 0);
    setEntryLabel(nav, 'e3', 'x');
    expect(nav).toEqual(copy);
  });
});

describe('backpack edits', () => {
  const tabs = [{ page: 'a' }, { page: 'b' }];

  it('adds a page as a tab only once', () => {
    expect(addTab(tabs, 'c')).toEqual([...tabs, { page: 'c' }]);
    expect(addTab(tabs, 'a')).toBe(tabs);
  });

  it('never removes the last tab', () => {
    expect(removeTab(tabs, 'a')).toEqual([{ page: 'b' }]);
    expect(removeTab(config.backpack.tabs, 'bag')).toBe(config.backpack.tabs);
  });

  it('reorders tabs without nesting them', () => {
    expect(moveTab(tabs, 'a', 'b', 0)).toEqual([{ page: 'b' }, { page: 'a' }]);
    expect(moveTab(tabs, 'b', 'a', -1)).toEqual([{ page: 'b' }, { page: 'a' }]);
    expect(moveTab(tabs, 'a', 'a', 1)).toBe(tabs);
  });

  it('labels a tab, and a blank label restores the page name', () => {
    const named = setTabLabel(tabs, 'a', ' Bag ');
    expect(named[0]).toEqual({ page: 'a', label: 'Bag' });
    expect(setTabLabel(named, 'a', ' ')[0]).toEqual({ page: 'a' });
  });

  it('sets a width', () => {
    expect(withBackpackWidth({ tabs: [] }, 900)).toEqual({
      tabs: [],
      width: 900,
    });
  });

  it('gives back the backpack when the width does not change', () => {
    const plain = { tabs: [] };
    const wide = { tabs: [], width: 900 };
    expect(withBackpackWidth(plain, null)).toBe(plain);
    expect(withBackpackWidth(plain, 0)).toBe(plain);
    expect(withBackpackWidth(wide, 900)).toBe(wide);
  });

  it.each([null, undefined, 0, -5])('drops a width of %s', (width) => {
    expect(withBackpackWidth({ tabs: [], width: 900 }, width)).toEqual({
      tabs: [],
    });
  });
});

describe('pagesOfType', () => {
  it('lists the pages of one type in `@root` order', () => {
    const objects = new Map<string, AnyObject>(
      [
        ['a', 'main'],
        ['b', 'special'],
        ['c', 'main'],
      ].map(([id, pageType]) => [
        id!,
        { id, type: 'page', name: id, pageType } as AnyObject,
      ]),
    );
    const root = [{ id: 'c' }, { id: 'gone' }, { id: 'b' }, { id: 'a' }];
    expect(pagesOfType(objects, root, 'main').map((page) => page.id)).toEqual([
      'c',
      'a',
    ]);
  });
});
