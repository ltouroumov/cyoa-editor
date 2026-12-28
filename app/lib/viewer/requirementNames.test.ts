import { describe, expect, it } from 'vitest';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { requirementName } from '~/lib/viewer/requirementNames';

describe('requirementName', () => {
  const getObject = (id: string) =>
    id === 'a' ? ({ title: 'A' } as ProjectObj) : undefined;
  const rows = [
    {
      isButtonRow: true,
      buttonId: 'v',
      buttonText: 'Hard',
      objects: [],
    } as unknown as ProjectRow,
  ];

  it.each([
    ['a', 'A'],
    ['v', 'Hard'],
    ['lonely', null],
    ['zz', '???'],
  ])('names %s as %s', (id, name) => {
    expect(requirementName(id, getObject, rows, ['v', 'lonely'])).toBe(name);
  });
});
