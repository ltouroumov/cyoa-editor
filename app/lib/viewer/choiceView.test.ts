import { describe, expect, it } from 'vitest';

import {
  hasDetails,
  objectBackgroundColor,
  objectHeightClass,
  objectTemplateClass,
} from '~/lib/viewer/choiceView';

describe('objectBackgroundColor', () => {
  const red = { objectBgColorIsOn: true, objectBgColor: 'red' };

  it('uses private styling first, then the row, then the project', () => {
    const color = (obj: object, row: object, project?: object) =>
      objectBackgroundColor(obj as any, row as any, project as any);

    expect(color({ isPrivateStyling: true, styling: {} }, {})).toBe(
      'transparent',
    );
    expect(color({}, { styling: red })).toBe('red');
    expect(color({}, {}, { ...red, objectBgColor: 'blue' })).toBe('blue');
    expect(color({}, {})).toBe('transparent');
  });
});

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
