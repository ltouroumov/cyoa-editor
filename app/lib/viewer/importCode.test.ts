import { describe, expect, it, vi } from 'vitest';

import type { ProjectObj } from '~/lib/types/v1';
import { formatExportCode, formatLegacyExportCode } from '~/lib/viewer/export';
import { parseImportCode } from '~/lib/viewer/importCode';

const buttons = { variables: ['v1'], amounts: { pb: 4 } };

describe('build codes with button state', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});

  it('round-trips variables and points in the new format', () => {
    const code = formatExportCode({ a: 1, m: 2 }, {}, buttons);
    expect(code).toMatch(/^a;m:2;variables=[\w-]+;points=[\w-]+$/);
    expect(parseImportCode(code)).toMatchObject({
      selections: { a: 1, m: 2 },
      ...buttons,
    });
  });

  it('round-trips a code with only button state', () => {
    const code = formatExportCode({}, {}, buttons);
    expect(parseImportCode(code)).toMatchObject({
      selections: {},
      ...buttons,
    });
  });

  it('lists variables among the choices in the legacy format', () => {
    const obj = () => ({}) as ProjectObj;
    const code = formatLegacyExportCode({ a: 1 }, obj, ['v1']);
    expect(code).toBe('a,v1');
    expect(parseImportCode(code, ['v1'])).toMatchObject({
      selections: { a: 1 },
      variables: ['v1'],
    });
  });

  it('ignores a broken section', () => {
    const code = 'a;variables=%%%;points=bm90IGpzb24';
    expect(parseImportCode(code)).toMatchObject({
      selections: { a: 1 },
      variables: [],
      amounts: {},
    });
  });

  // Real projects have variables such as "Eye color".
  it.each([
    ['a,Eye color,b/ON#2', { a: 1, b: 2 }],
    ['Eye color', {}],
  ])('reads the legacy code %s', (code, selections) => {
    expect(parseImportCode(code, ['Eye color'])).toMatchObject({
      selections,
      variables: ['Eye color'],
    });
  });
});
