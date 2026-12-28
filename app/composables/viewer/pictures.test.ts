import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { parseImportCode } from '~/lib/viewer/importCode';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

vi.spyOn(console, 'log').mockImplementation(() => {});

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

const P = 'https://x/a.png';

const obj = (id: string, extra: object = {}) =>
  ({
    id,
    requireds: [],
    scores: [],
    addons: [],
    groups: [],
    ...extra,
  }) as unknown as ProjectObj;
const upload = (id: string, extra: object = {}) =>
  obj(id, { isImageUpload: true, ...extra });
const row = (id: string, objects: ProjectObj[], extra: object = {}) =>
  ({
    id,
    objects,
    requireds: [],
    resultGroupId: '',
    allowedChoices: 0,
    ...extra,
  }) as unknown as ProjectRow;

const withUploads = () => {
  const file = makeProject();
  file.data.rows.push(
    row('up', [
      upload('u'),
      upload('uq', { scores: [{ id: 'q', value: '20', requireds: [] }] }),
      upload('ux', { cleanACtivatedOnSelect: true }),
      upload('ur', {
        requireds: [{ type: 'id', required: true, reqId: 'a', requireds: [] }],
      }),
      upload('um', {
        isSelectableMultiple: true,
        numMultipleTimesPluss: '3',
        numMultipleTimesMinus: '0',
      }),
    ]),
    row('one', [obj('o1'), upload('ou')], { allowedChoices: 1 }),
    row('info', [upload('ui')], { isInfoRow: true }),
    row('fx', [
      obj('dz', { deactivateOtherChoice: true, deactivateThisChoice: 'u' }),
      upload('um2', { activateOtherChoice: true, activateThisChoice: 'm' }),
    ]),
  );
  return file;
};

describe('player pictures', () => {
  let store: ReturnType<typeof useViewerProjectStore>;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useViewerProjectStore();
    store.store = { status: 'loaded', file: withUploads(), local: false };
  });

  it('adds a picture and selects the choice', () => {
    expect(store.setPicture('u', P)).toBe(true);
    expect(store.pictures).toEqual({ u: P });
    expect(store.selected).toEqual({ u: 1 });
    expect(store.buildModified).toBe(true);
  });

  it('selects a multiple choice once', () => {
    store.setPicture('um', P);
    expect(store.selected).toEqual({ um: 1 });
  });

  it.each(['uq', 'ui'])(
    'keeps the picture of %s without selecting it',
    (id) => {
      expect(store.setPicture(id, P)).toBe(true);
      expect(store.selected).toEqual({});
    },
  );

  it('takes nothing away', () => {
    store.setSelected('o1', true);
    store.setPicture('ou', P);
    store.setPicture('ux', P);
    expect(store.selected).toEqual({ o1: 1 });
    expect(Object.keys(store.pictures)).toEqual(['ou', 'ux']);
  });

  it('keeps the count of a choice that selecting would reset', () => {
    store.setSelected('m', true);
    store.incSelected('m', 2);
    store.setPicture('um2', P);
    expect(store.selected).toEqual({ m: 3 });
  });

  it('loads a legacy code in the order it was selected', () => {
    // `dz` deactivates `u` when it comes after it, so the order matters
    const code = parseImportCode(`dz,u/IMG#${P}`)!;
    store.loadSelection(code.selections, code);
    expect(store.selected).toEqual({ dz: 1, u: 1 });
    expect(store.pictures).toEqual({ u: P });
  });

  it('refuses unmet requirements, other choices and bad values', () => {
    expect(store.setPicture('ur', P)).toBe(false);
    expect(store.setPicture('a', P)).toBe(false);
    expect(store.setPicture('u', 'javascript:1')).toBe(false);
    expect(store.pictures).toEqual({});
  });

  it('keeps the picture through deselection and removal keeps the selection', () => {
    store.setPicture('u', P);
    store.setSelected('u', false);
    expect(store.pictures).toEqual({ u: P });
    store.setSelected('u', true);
    store.removePicture('u');
    expect(store.selected).toEqual({ u: 1 });
    expect(store.pictures).toEqual({});
  });

  it('keeps pictures when a choice wipes the build, not on reset or project change', () => {
    store.setPicture('u', P);
    store.setSelected('k', true);
    expect(store.pictures).toEqual({ u: P });
    store.clearChoices();
    expect(store.pictures).toEqual({});
    store.setPicture('u', P);
    store.unloadProject();
    expect(store.pictures).toEqual({});
  });

  it('counts a lone picture as a choice', () => {
    store.setPicture('ui', P);
    expect(store.hasChoices).toBe(true);
  });

  it('replaces pictures on load, dropping those of choices that take none', () => {
    store.setPicture('u', P);
    store.loadSelection(
      { a: 1 },
      { variables: [], amounts: {}, pictures: { a: P, um: P, gone: P } },
    );
    expect(store.selected).toEqual({ a: 1 });
    expect(store.pictures).toEqual({ um: P });
  });
});
