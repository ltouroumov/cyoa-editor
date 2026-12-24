import { isNil, mergeRight } from 'ramda';

import type { ViewerProjectCache } from '~/lib/shared/tables/viewer_projects';
import type { Project } from '~/lib/types/v1';

/** The library entry for a project loaded from a file. */
export function buildLocalProjectEntry(
  data: Project,
  existing: ViewerProjectCache | undefined,
  projectId: string,
  now: Date,
): ViewerProjectCache {
  const title = data.rows[0].title;

  if (isNil(existing)) {
    return {
      id: projectId,
      title,
      file_url: `file://${projectId}.json`,
      cachedAt: now,
      origin: 'local',
    };
  }

  return mergeRight(existing, { title, cachedAt: now });
}
