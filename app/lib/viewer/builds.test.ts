import { describe, expect, it } from 'vitest';

import { ProjectMatch } from '~/lib/types/viewer/builds';
import { matchBuild } from '~/lib/viewer/builds';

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
