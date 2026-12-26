import { describe, expect, it } from 'vitest';

import {
  hasDetails,
  objectHeightClass,
  objectTemplateClass,
} from '~/lib/viewer/choiceView';

describe('choice layout', () => {
  it('maps templates, defaulting to image on top', () => {
    expect(objectTemplateClass('2')).toBe('obj-template-left');
    expect(objectTemplateClass('9')).toBe('obj-template-top');
  });

  it('limits the height by width unless overflow is allowed', () => {
    const height = (opts: object) =>
      objectHeightClass({} as any, {} as any, opts);

    expect(height({ width: 'col-md-4' })).toBe('mh-6');
    expect(height({ allowOverflow: true })).toBeNull();
    expect(height({ showObjectOverflow: true })).toBeNull();
  });

  it('has details when there is text or an addon', () => {
    expect(hasDetails({ text: '', addons: [] } as any)).toBe(false);
    expect(hasDetails({ text: 'x', addons: [] } as any)).toBe(true);
    expect(hasDetails({ text: '', addons: [{}] } as any)).toBe(true);
  });
});
