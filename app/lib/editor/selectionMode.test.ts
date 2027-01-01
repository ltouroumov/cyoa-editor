import { describe, expect, it } from 'vitest';

import { selectionModeOf } from '~/lib/editor/selectionMode';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

describe('selectionModeOf', () => {
  it('is automatic without the component', () => {
    expect(selectionModeOf({})).toBe('auto');
  });

  it('reads the mode of the component', () => {
    expect(
      selectionModeOf({
        'selection-mode': {
          type: ComponentType.SelectionMode,
          mode: 'manual',
        },
      }),
    ).toBe('manual');
  });
});
