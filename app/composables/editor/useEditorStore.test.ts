import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { useEditorStore } from '~/composables/editor/useEditorStore';

beforeAll(() => {
  for (const name of ['ref', 'computed', 'nextTick'] as const) {
    vi.stubGlobal(name, vue[name]);
  }
});

it('goes back to the first screen from deeper in the stack', () => {
  setActivePinia(createPinia());
  const store = useEditorStore();
  for (const type of ['a', 'b', 'c']) store.pushScreen({ type });
  store.popStack(0);
  expect(store.stack).toEqual([{ type: 'a' }]);
});
