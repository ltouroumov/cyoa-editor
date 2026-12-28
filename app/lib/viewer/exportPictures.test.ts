import { describe, expect, it, vi } from 'vitest';

import type { ProjectObj } from '~/lib/types/v1';
import { formatExportCode, formatLegacyExportCode } from '~/lib/viewer/export';
import { parseImportCode } from '~/lib/viewer/importCode';

vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

const objects: Record<string, object> = {
  a: {},
  u: { isImageUpload: true },
  v: { isImageUpload: true },
  um: { isImageUpload: true, isSelectableMultiple: true },
};
const getObject = (id: string) => objects[id] as ProjectObj;

const F = 'data:image/png;base64,iVBOR+/w==';
const L = 'https://x/a,b,c.png';

describe('build codes with pictures', () => {
  it('writes upload choices the way the legacy viewer reads them', () => {
    expect(
      formatLegacyExportCode({ a: 1, u: 1, v: 1, um: 2 }, getObject, [], {
        u: F,
        um: F,
      }),
    ).toBe('a,u/IMG#data:image/png;base64/CHAR#iVBOR+/w==,v/IMG#,um/ON#2');
  });

  it('leaves a picture on an unselected choice out of a legacy code', () =>
    expect(formatLegacyExportCode({ a: 1 }, getObject, [], { u: L })).toBe(
      'a',
    ));

  it('round-trips a legacy code, commas in a link included', () => {
    const code = formatLegacyExportCode({ a: 1, u: 1, v: 1 }, getObject, [], {
      u: L,
    });
    expect(parseImportCode(code)).toMatchObject({
      selections: { a: 1, u: 1, v: 1 },
      pictures: { u: L },
    });
  });

  it('round-trips the new format, unselected pictures and a picture-only code included', () => {
    expect(
      parseImportCode(formatExportCode({ a: 1 }, {}, undefined, { u: F })),
    ).toMatchObject({ selections: { a: 1 }, pictures: { u: F } });
    expect(
      parseImportCode(formatExportCode({}, {}, undefined, { u: L })),
    ).toMatchObject({ selections: {}, pictures: { u: L } });
  });

  it('writes an uploaded file as it is, without encoding it again', () => {
    const code = formatExportCode({ a: 1 }, {}, undefined, { u: F });
    expect(code).toBe('a;file=u:png:iVBOR+/w==');
  });

  it('round-trips several files beside a link, with or without choices', () => {
    const pictures = { u: F, 'v:1': 'data:image/webp;base64,UklG', um: L };
    expect(
      parseImportCode(formatExportCode({}, {}, undefined, pictures)),
    ).toMatchObject({ selections: {}, pictures });
  });

  it('ignores a damaged file section', () => {
    expect(
      parseImportCode('a;file=u:svg+xml:AAAA;file=v:png:<x>;file=nothing'),
    ).toMatchObject({ selections: { a: 1 }, pictures: {} });
  });

  it('keeps the order of a legacy code', () => {
    const result = parseImportCode(
      `a,u/IMG#${L.replaceAll(',', '/CHAR#')},b/ON#2`,
    );
    expect(Object.keys(result!.selections)).toEqual(['a', 'u', 'b']);
  });

  it('ignores unsafe and damaged pictures', () => {
    expect(parseImportCode('a,u/IMG#javascript:alert(1)')).toMatchObject({
      selections: { a: 1, u: 1 },
      pictures: {},
    });
    expect(parseImportCode('a;images=%%%')).toMatchObject({
      selections: { a: 1 },
      pictures: {},
    });
  });
});
