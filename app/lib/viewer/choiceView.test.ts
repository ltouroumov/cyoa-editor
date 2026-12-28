import { describe, expect, it } from 'vitest';

import {
  hasDetails,
  isUnclickable,
  objectHeightClass,
  objectTemplateClass,
} from '~/lib/viewer/choiceView';

describe('choice layout', () => {
  it.each([
    ['2', 'obj-template-left'],
    [2, 'obj-template-left'],
    [3, 'obj-template-right'],
    ['9', 'obj-template-top'],
  ])('maps template %j', (template, expected) => {
    expect(objectTemplateClass(template, true)).toBe(expected);
  });

  it('puts a side template on top when there is no image', () => {
    expect(objectTemplateClass('2', false)).toBe('obj-template-top');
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

describe('unclickable choices', () => {
  it('covers non-selectable choices and object buttons', () => {
    expect(isUnclickable({ isNotSelectable: true } as any)).toBe(true);
    expect(isUnclickable({ isButtonObject: true } as any)).toBe(true);
    expect(isUnclickable({} as any)).toBe(false);
  });
});
