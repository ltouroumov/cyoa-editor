import { describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { compressData, readVersionData } from '~/lib/editor/versionData';

describe('version data', () => {
  it('reads back what it compressed', async () => {
    const blob = await compressData(DefaultProject);
    expect(blob.size).toBeLessThan(JSON.stringify(DefaultProject).length);
    expect(await readVersionData(blob)).toEqual(DefaultProject);
  });

  it('passes uncompressed data through', async () => {
    expect(await readVersionData(DefaultProject)).toBe(DefaultProject);
  });
});
