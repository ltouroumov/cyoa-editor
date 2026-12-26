import * as R from 'ramda';
import { chain, groupBy, head, map, prop, toPairs } from 'ramda';

import type {
  SavedBuildData,
  SavedBuildGroup,
  SavedBuildItem,
  SavedBuildProject,
} from '~/lib/shared/tables/viewer_builds';
import type {
  ProjectFile,
  ProjectObj,
  ProjectRow,
  ProjectStore,
} from '~/lib/types/v1';
import { ProjectMatch } from '~/lib/types/viewer/builds';
import type { Selections } from '~/lib/types/viewer/selection';

export const getProjectInfo = (store: ProjectStore): SavedBuildProject => {
  if (store.status === 'loaded') {
    return {
      projectId: store.file.projectId,
      name: store.file.projectName,
      hash: store.file.projectHash,
    };
  } else {
    throw new Error('No project loaded');
  }
};

export const getSelectedItems = (
  selected: Selections,
  backpack: ProjectRow[],
  getObject: (id: string) => ProjectObj,
  getObjectRow: (id: string) => string,
  getRow: (id: string) => ProjectRow,
): SavedBuildGroup[] => {
  const selectedChoices = map(
    ([id, count]): SavedBuildItem & { groupId: string } => {
      const obj: ProjectObj = getObject(id);
      const row: ProjectRow = getRow(getObjectRow(id));
      return {
        objId: obj.id,
        title: obj.title,
        count,
        groupId: head(obj.groups)?.id ?? row.resultGroupId,
      };
    },
    toPairs(selected),
  );

  const choicesByGroup: Partial<Record<string, SavedBuildItem[]>> = groupBy(
    prop('groupId'),
    selectedChoices,
  );

  return chain((row: ProjectRow): SavedBuildGroup[] => {
    if (row.resultGroupId in choicesByGroup) {
      return [
        {
          rowId: row.id,
          title: row.title,
          items: choicesByGroup[row.resultGroupId] ?? [],
        },
      ];
    } else {
      return [];
    }
  }, backpack);
};

/** The first build format stored only the selection, with no grouped choices. */
export const isCodeOnlyBuild = (build: SavedBuildData): boolean =>
  !build.groups;

export const selectionsFromBuild = (build: SavedBuildData): Selections =>
  build.selected ??
  R.reduce(
    (acc: Selections, item: SavedBuildItem) =>
      R.assoc(item.objId, item.count, acc),
    {},
    R.chain(R.prop('items'), build.groups),
  );

export const createBuildBackup = (
  builds: SavedBuildData[],
  exportedAt: Date,
) => ({
  version: 1 as const,
  exportedAt: exportedAt.toISOString(),
  builds,
});

/** An imported build replaces a saved one only when it is newer. */
export const shouldReplaceBuild = (
  existing: SavedBuildData | undefined,
  incoming: SavedBuildData,
): boolean =>
  !existing ||
  new Date(incoming.updatedAt).getTime() >
    new Date(existing.updatedAt).getTime();

export function matchBuild(
  project: ProjectFile,
  build: SavedBuildData,
): ProjectMatch {
  if (
    project.projectId === build.project.projectId ||
    project.projectHash === build.project.hash
  ) {
    return ProjectMatch.Hash;
  }
  if (project.projectName === build.project.name) {
    return ProjectMatch.Name;
  }
  return ProjectMatch.None;
}
