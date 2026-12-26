import { describe, expect, it } from 'vitest';

import { ProjectMatch } from '~/lib/types/viewer/builds';
import { isCodeOnlyBuild, matchBuild } from '~/lib/viewer/builds';

describe('matchBuild', () => {
  const file = { projectId: '1', projectHash: 'h', projectName: 'n' } as any;
  const match = (project: object) => matchBuild(file, { project } as any);

  it('matches by id or content, then by name', () => {
    expect(match({ projectId: '2', hash: 'h' })).toBe(ProjectMatch.Hash);
    expect(match({ projectId: '2', hash: 'x', name: 'n' })).toBe(
      ProjectMatch.Name,
    );
    expect(match({ projectId: '2', hash: 'x', name: 'm' })).toBe(
      ProjectMatch.None,
    );
  });
});

describe('isCodeOnlyBuild', () => {
  it('is true only for builds saved before choices were grouped', () => {
    expect(isCodeOnlyBuild({ selected: { a: 1 } } as never)).toBe(true);
    expect(isCodeOnlyBuild({ groups: [], selected: { a: 1 } } as never)).toBe(
      false,
    );
    expect(isCodeOnlyBuild({ groups: [] } as never)).toBe(false);
  });
});
