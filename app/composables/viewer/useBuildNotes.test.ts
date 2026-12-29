import { createPinia, setActivePinia, storeToRefs } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref, shallowRef } from 'vue';

import { useBuildNotes } from '~/composables/viewer/useBuildNotes';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';

// The composables rely on Nuxt auto-imports.
vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);
vi.stubGlobal('computed', computed);

describe('useBuildNotes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const setup = () => {
    const { buildModified } = storeToRefs(useViewerProjectStore());
    return { buildModified, ...useBuildNotes() };
  };

  it('marks the build modified when a note is added or removed', () => {
    const { buildModified, createNote, removeNote } = setup();
    createNote('obj:a');
    expect(buildModified.value).toBe(true);

    buildModified.value = false;
    removeNote('obj:a');
    expect(buildModified.value).toBe(true);
  });

  it('marks the build modified when a note is edited', () => {
    const { buildModified, markNotesModified } = setup();
    markNotesModified();
    expect(buildModified.value).toBe(true);
  });
});
