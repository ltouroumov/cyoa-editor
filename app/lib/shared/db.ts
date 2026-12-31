import Dexie, { type EntityTable, type Transaction } from 'dexie';

import { cleanDetails } from '~/lib/shared/projectDetails';
import type {
  EditorProject,
  EditorProjectVersion,
} from '~/lib/shared/tables/editor_projects';
import type { SavedBuildData } from '~/lib/shared/tables/viewer_builds';
import type { ViewerProjectCache } from '~/lib/shared/tables/viewer_projects';
import { createUuid } from '~/lib/shared/uuid';

export class AppDb extends Dexie {
  viewer_builds!: EntityTable<SavedBuildData, 'id'>;
  viewer_projects_cache!: EntityTable<ViewerProjectCache, 'id'>;

  editor_projects!: EntityTable<EditorProject, 'id'>;
  editor_projects_versions!: EntityTable<EditorProjectVersion, 'id'>;

  constructor() {
    super('cyoa-editor');
    this.version(1).stores({
      builds: '++id',
    });

    this.version(2).stores({
      builds: '++id, name',
      projects: '++id, name',
      projects_versions: '++id, projectId',
    });

    this.version(3)
      .stores({
        viewer_builds: '++id, name',
        viewer_projects_cache: '++id, title',

        editor_projects: '++id, name',
        editor_projects_versions: '++id, projectId',
      })
      .upgrade(async (tx) => {
        await renameTable(tx, 'builds', 'viewer_builds');
        await renameTable(tx, 'projects', 'editor_projects');
        await renameTable(tx, 'projects_versions', 'editor_projects_versions');
      });

    this.version(4)
      .stores({ editor_projects: '++id, name, &uuid' })
      .upgrade(addUuids);

    this.version(5).stores({}).upgrade(repairRevisions);
  }
}

/** Each project gets a uuid, and its current entry what the library knows. */
async function addUuids(tx: Transaction): Promise<void> {
  const projects = tx.table<EditorProject, number>('editor_projects');
  const versions = tx.table<EditorProjectVersion, number>(
    'editor_projects_versions',
  );
  for (const project of await projects.toArray()) {
    await projects.update(project.id, { uuid: createUuid() });
    if (project.currentVersionId === undefined) continue;
    const current = await versions.get(project.currentVersionId);
    if (!current) continue;
    await versions.update(current.id, {
      details: cleanDetails(project),
      revision: project.currentVersion,
      savedAt: current.updatedAt ?? current.createdAt,
    });
  }
}

/**
 * Old builds stored a revision of 0, or none. Neither can be written to a file.
 */
async function repairRevisions(tx: Transaction): Promise<void> {
  const projects = tx.table<EditorProject, number>('editor_projects');
  const versions = tx.table<EditorProjectVersion, number>(
    'editor_projects_versions',
  );
  for (const {
    id,
    currentVersion,
    currentVersionId,
  } of await projects.toArray()) {
    if (Number.isInteger(currentVersion) && currentVersion >= 1) continue;
    await projects.update(id, { currentVersion: 1 });
    if (currentVersionId !== undefined) {
      await versions.update(currentVersionId, { revision: 1 });
    }
  }
}

async function renameTable(
  tx: Transaction,
  oldName: string,
  newName: string,
): Promise<void> {
  const oldItems = await tx.table(oldName).toArray();
  await tx.table(newName).bulkPut(oldItems);
}

export function createDexie(): AppDb {
  return new AppDb();
}
