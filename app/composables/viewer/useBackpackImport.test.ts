import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useBackpackImport } from '~/composables/viewer/useBackpackImport';

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

describe('useBackpackImport', () => {
  beforeEach(() => setActivePinia(createPinia()));

  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const read = (code: string) => useBackpackImport().readImportCode(code);

  it('reads legacy codes, ignoring stray separators', () => {
    expect(read(',a,b/ON#3,')).toEqual({
      selections: { a: 1, b: 3 },
      variables: [],
      amounts: {},
      pictures: {},
      notes: undefined,
    });
  });

  it('reads new codes', () => {
    expect(read('a;b:2')).toEqual({
      selections: { a: 1, b: 2 },
      variables: [],
      amounts: {},
      pictures: {},
      notes: undefined,
    });
  });

  it('reads nothing from a blank code', () => {
    expect(read('   ')).toBeNull();
  });

  it('keeps the choices when the notes are damaged', () => {
    expect(read('a;notes=%%%')?.selections).toEqual({ a: 1 });
  });
});
