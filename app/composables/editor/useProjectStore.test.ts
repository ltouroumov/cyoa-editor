import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { useProjectStore } from '~/composables/editor/useProjectStore';
import { buildStackFromObjectId } from '~/lib/editor/screenStack';
import { ObjectType } from '~/lib/types/v2/objects/base';

beforeAll(() => {
  for (const name of ['ref', 'computed'] as const) {
    vi.stubGlobal(name, vue[name]);
  }
});

beforeEach(() => setActivePinia(createPinia()));

// Deleting an object keeps what was inside it, cut off from `@root`.
it.each([
  ['its choice', 'c'],
  ['the row above it', 'r'],
])('opens no screen for an addon after deleting %s', (_, deleted) => {
  const store = useProjectStore();
  for (const [id, type] of [
    ['p', ObjectType.page],
    ['r', ObjectType.row],
    ['c', ObjectType.choice],
    ['a', ObjectType.addon],
  ] as const) {
    store.objects.set(id, { id, type } as any);
  }
  store.children.set('@root', [{ id: 'p' }]);
  store.children.set('p', [{ id: 'r' }]);
  store.children.set('r', [{ id: 'c' }]);
  store.children.set('c', [{ id: 'a' }]);
  expect(buildStackFromObjectId(store, 'a')).toHaveLength(4);

  const parentId = store.getParent(deleted)!;
  store.objects.delete(deleted);
  store.children.set(parentId, []);

  expect(buildStackFromObjectId(store, 'a')).toEqual([]);
});

// A file may hold a cycle. The walk up must end, or opening a result hangs.
it('finds no parents inside a cycle', () => {
  const store = useProjectStore();
  store.objects.set('a', { id: 'a', type: ObjectType.row } as any);
  store.objects.set('b', { id: 'b', type: ObjectType.choice } as any);
  store.children.set('a', [{ id: 'b' }]);
  store.children.set('b', [{ id: 'a' }]);
  let steps = 0;
  vi.spyOn(store.objects, 'has').mockImplementation((id) => {
    if (++steps > 100) throw new Error('the walk does not end');
    return id === 'a' || id === 'b';
  });

  expect(store.getParents('b')).toEqual([]);
});
