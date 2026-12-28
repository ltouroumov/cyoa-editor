import { describe, expect, it } from 'vitest';

import { exportFileName, partFileName } from './fileNames';

describe('export file names', () => {
  it('dates the download', () => {
    const day = new Date(2026, 11, 28);
    expect(exportFileName('zip', day)).toBe('backpack-2026-12-28.zip');
  });
  it('numbers parts so that they sort', () => {
    expect(partFileName(0, 12)).toBe('backpack-01.png');
    expect(partFileName(99, 120)).toBe('backpack-100.png');
    expect(partFileName(0, 120)).toBe('backpack-001.png');
  });
});
