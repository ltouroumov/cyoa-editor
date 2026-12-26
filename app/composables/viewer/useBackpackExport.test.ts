import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref, shallowRef } from 'vue';

import { useBackpackExport } from '~/composables/viewer/useBackpackExport';
import { useBackpackImport } from '~/composables/viewer/useBackpackImport';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { makeProject } from '~/lib/viewer/testing/fixtureProject';

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

const textOptions = { exportHeaders: true, exportAddons: false };
const note = { id: 'obj:a', title: '', text: 'hi' };

describe('useBackpackExport', () => {
  let store: ReturnType<typeof useViewerProjectStore>;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useViewerProjectStore();
    store.store = { status: 'loaded', file: makeProject(), local: false };
    store.setSelected({ a: 1, m: 2 }, true, true);
  });

  it('writes new and legacy build codes', () => {
    const { createExportCode } = useBackpackExport();

    expect(createExportCode({})).toBe('a;m:2');
    expect(createExportCode({ legacy: true })).toBe('a,m/ON#2');
  });

  it('writes the choices as text, grouped by backpack row', () => {
    const { createExportText } = useBackpackExport();

    expect(createExportText(textOptions)).toBe('**Result**\nA, M x 2');
  });

  it('carries notes in the code and the text', () => {
    store.buildNotes = { 'obj:a': note };
    const { createExportCode, createExportText } = useBackpackExport();

    const imported = useBackpackImport().readImportCode(createExportCode({}));
    expect(imported?.notes).toEqual({ 'obj:a': note });
    expect(createExportText(textOptions)).toBe(
      '**Result**\nA, M x 2\n\n==Build Notes==\n**Result**\nA: hi',
    );
  });

  it('writes titles with their phrases and without markup', async () => {
    const { data } = makeProject();
    data.words = [{ id: '#pet', replaceText: 'cat' }];
    data.backpack[0].title = 'Your #pet';
    const needs = (beforeText: string) => ({
      type: 'id',
      required: true,
      showRequired: true,
      reqId: 'a',
      requireds: [],
      beforeText,
      afterText: '<i>#pet</i>',
    });
    Object.assign(data.rows[0].objects[0], {
      title: 'A <b>#pet</b>',
      requireds: [needs('Needs #pet')],
      addons: [
        {
          title: '<i>#pet</i> toy',
          text: 'for #pet',
          requireds: [needs('Toy of #pet')],
        },
      ],
    });
    // The addon's condition is met by the choice it belongs to.
    store.store = {
      status: 'loaded',
      file: { ...makeProject(), projectName: 'The <b>#pet</b> tale', data },
      local: false,
    };
    store.setSelected({ a: 1 }, true, true);
    let blob: Blob | undefined;
    vi.stubGlobal('document', {
      createElement: () => ({ click() {}, remove() {}, style: {} }),
      body: { appendChild() {} },
    });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob;
      return 'blob:test';
    });
    const { createExportText, createExportCode, downloadMarkdown } =
      useBackpackExport();

    expect(createExportText({ exportHeaders: true, exportAddons: true })).toBe(
      '**Your cat**\nA cat [cat toy]',
    );
    expect(createExportCode({})).toBe('a');

    downloadMarkdown();
    const markdown = await blob!.text();
    expect(markdown).toContain('# The cat tale');
    expect(markdown).toContain('- Needs cat A cat cat');
    expect(markdown).toContain('- Toy of cat A cat cat');
    expect(markdown).toContain('## Your cat');
    expect(markdown).toContain('### A cat');
    expect(markdown).toContain('#### cat toy');
    expect(markdown).toContain('for cat');
    expect(markdown).not.toMatch(/#pet|<b>|<i>/);
    vi.unstubAllGlobals();
    vi.stubGlobal('ref', ref);
    vi.stubGlobal('shallowRef', shallowRef);
  });

  it('writes the choices as Markdown', async () => {
    store.buildNotes = {
      'obj:a': note,
      'row:bp': { id: 'row:bp', title: '', text: 'row note' },
      'build-1': { id: 'build-1', title: 'Story', text: 'global' },
    };
    let blob: Blob | undefined;
    vi.stubGlobal('document', {
      createElement: () => ({ click() {}, remove() {}, style: {} }),
      body: { appendChild() {} },
    });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob;
      return 'blob:test';
    });

    useBackpackExport().downloadMarkdown();

    expect(await blob!.text()).toMatchSnapshot();
    vi.unstubAllGlobals();
    vi.stubGlobal('ref', ref);
    vi.stubGlobal('shallowRef', shallowRef);
  });
});
