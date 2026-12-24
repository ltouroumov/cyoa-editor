import { describe, expect, it } from 'vitest';

import {
  DefaultDisplaySettings,
  repairDisplaySettings,
  resolveDisplaySettings,
} from '~/lib/viewer/displaySettings';

const custom = (settings?: object, extra = {}) =>
  ({ type: 'custom', settings, ...extra }) as any;

describe('repairDisplaySettings', () => {
  it('replaces custom settings that are missing', () => {
    expect(repairDisplaySettings(custom(undefined, { name: 'x' }))).toEqual({
      type: 'custom',
      settings: DefaultDisplaySettings,
    });
  });

  it('replaces custom settings with the wrong keys', () => {
    expect(repairDisplaySettings(custom({ hideRowText: true }))).toEqual({
      type: 'custom',
      settings: DefaultDisplaySettings,
    });
  });

  it('drops leaked settings from a preset', () => {
    expect(
      repairDisplaySettings({
        type: 'preset',
        name: 'minimal',
        settings: {},
      } as any),
    ).toEqual({ type: 'preset', name: 'minimal' });
  });
});

describe('resolveDisplaySettings', () => {
  it('applies overrides on top of a preset', () => {
    const result = resolveDisplaySettings(
      { type: 'preset', name: 'minimal' },
      { hideRowText: false },
    );

    expect(result.hideRowText).toBe(false);
    expect(result.hideRowImages).toBe(true);
  });
});
