import { describe, expect, it } from 'vitest';

import { SECTIONS, SECTION_MENUS, toEditorRoot } from '~/lib/editor/sections';

describe('editor sections', () => {
  it('groups every section into one menu', () => {
    expect(SECTION_MENUS.map((m) => [m.label, m.roots])).toEqual([
      ['Content', ['content']],
      ['Logic', ['scores', 'variables', 'groups', 'words']],
      ['Design', ['styles', 'media']],
    ]);
    expect(SECTION_MENUS.flatMap((m) => m.roots).sort()).toEqual(
      Object.keys(SECTIONS).sort(),
    );
  });

  it('opens Content for a root it does not know', () => {
    expect(toEditorRoot('words')).toBe('words');
    for (const value of [undefined, '', 'nope', 'toString', 'constructor']) {
      expect(toEditorRoot(value)).toBe('content');
    }
  });
});
