import { describe, expect, it } from 'vitest';

import { assertSupportedVersion } from './formatVersion';

import { ImportError } from '~/lib/import/ImportError';

describe('assertSupportedVersion', () => {
  it('refuses a project from a newer version', () => {
    const newer = () => assertSupportedVersion({ formatVersion: 3 });
    expect(newer).toThrow(ImportError);
    expect(newer).toThrow(/newer version/);
  });

  it.each([{ formatVersion: 2 }, {}, null])('accepts %o', (data) => {
    expect(() => assertSupportedVersion(data)).not.toThrow();
  });
});
