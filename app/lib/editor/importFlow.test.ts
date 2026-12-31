import { describe, expect, it, vi } from 'vitest';

import { prepareImport } from '~/lib/editor/importFlow';

describe('prepareImport', () => {
  const steps = () => {
    const state = { isAbandoned: false };
    return {
      state,
      save: vi.fn(async () => true),
      check: vi.fn(async () => 'checked'),
      isAbandoned: () => state.isAbandoned,
    };
  };

  it('saves, then compares', async () => {
    const { save, check, isAbandoned } = steps();
    expect(await prepareImport({ save, check, isAbandoned })).toBe('checked');
    expect(save).toHaveBeenCalledBefore(check);
  });

  it('stops when the save fails', async () => {
    const { check, isAbandoned } = steps();
    const save = async () => false;

    expect(await prepareImport({ save, check, isAbandoned })).toBeUndefined();
    expect(check).not.toHaveBeenCalled();
  });

  it('gives nothing to import once closed during the save', async () => {
    const { state, check, isAbandoned } = steps();
    const save = async () => {
      state.isAbandoned = true;
      return true;
    };

    expect(await prepareImport({ save, check, isAbandoned })).toBeUndefined();
    expect(check).not.toHaveBeenCalled();
  });

  it('gives nothing to import once closed during the comparison', async () => {
    const { state, save, isAbandoned } = steps();
    const check = async () => {
      state.isAbandoned = true;
      return 'checked';
    };

    expect(await prepareImport({ save, check, isAbandoned })).toBeUndefined();
  });
});
