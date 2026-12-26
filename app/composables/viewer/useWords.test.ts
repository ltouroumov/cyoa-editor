import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

describe('useWords', () => {
  let store: ReturnType<typeof useViewerProjectStore>;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useViewerProjectStore();
  });

  const load = (words?: { id: string; replaceText: string }[]) => {
    const file = makeProject();
    file.data.words = words;
    Object.assign(file.data.rows[0].objects[0], {
      textfieldIsOn: true,
      idOfTheTextfieldWord: '#pet',
      wordChangeSelect: 'cat',
    });
    store.store = { status: 'loaded', file, local: false };
  };

  it('follows selection changes and point totals', () => {
    load([
      { id: '#pet', replaceText: 'pet' },
      { id: 'q', replaceText: '' },
    ]);
    const { expand } = useWords();

    expect(expand.value('#pet q')).toBe('pet 5');
    store.setSelected('a', true);
    expect(expand.value('#pet q')).toBe('cat 5');
    store.setSelected('a', false);
    expect(expand.value('#pet q')).toBe('pet 5');
  });

  it('keeps the same expander when a project has no words', () => {
    load();
    const { expand } = useWords();
    const before = expand.value;

    store.setSelected('a', true);

    expect(expand.value).toBe(before);
  });
});
