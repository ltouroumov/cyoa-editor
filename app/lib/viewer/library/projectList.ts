import {
  concat,
  indexBy,
  isNil,
  keys,
  mergeLeft,
  prop,
  propEq,
  uniq,
} from 'ramda';

import type {
  ProjectListEntry,
  ViewerProject,
} from '~/lib/types/viewer/library';

/** Combines the stored projects with the ones offered remotely. */
export function mergeProjectLists(
  local: ViewerProject[],
  remote: ViewerProject[],
): ProjectListEntry[] {
  // index the projects by ID
  const localProjects = indexBy(prop('id'), local);
  const remoteProjects = indexBy(prop('id'), remote);
  // compute the union of the two indexes
  const allProjectIds = uniq(concat(keys(localProjects), keys(remoteProjects)));
  // build the list of projects
  return allProjectIds
    .map((id): ProjectListEntry => {
      const localProject = localProjects[id];
      const remoteProject = remoteProjects[id];
      if (isNil(remoteProject)) {
        return mergeLeft(localProject, { source: 'local' as const });
      } else if (isNil(localProject)) {
        return mergeLeft(remoteProject, { source: 'remote' as const });
      } else {
        const projectInfo = mergeLeft(remoteProject, localProject);
        return mergeLeft(projectInfo, { source: 'cached' as const });
      }
    })
    .toSorted((a, b) => {
      // local-only projects should be listed first
      if (a.source === 'local' && b.source !== 'local') return -1;
      if (a.source !== 'local' && b.source === 'local') return 1;
      // cached projects should be listed next
      if (a.source === 'cached' && b.source !== 'cached') return -1;
      if (a.source !== 'cached' && b.source === 'cached') return 1;
      // remote-only projects should be listed last
      if (a.source === 'remote' && b.source !== 'remote') return 1;
      if (a.source !== 'remote' && b.source === 'remote') return -1;

      if (a.source === b.source && a.source === 'remote') {
        const aIndex = remote.findIndex(propEq(a.id, 'id'));
        const bIndex = remote.findIndex(propEq(b.id, 'id'));
        // preserve the order of the remote projects in the list
        return aIndex - bIndex;
      } else {
        // sort by title when the sources are the same
        return a.title.localeCompare(b.title);
      }
    });
}
