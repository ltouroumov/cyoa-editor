/** Prunes and compresses one project's versions. Run in a worker. */
import { versionsToDelete, type VersionTime } from '~/lib/editor/retention';
import { compressData } from '~/lib/editor/versionData';
import type { AppDb } from '~/lib/shared/db';
import type { Project } from '~/lib/types/v2';

const ofProject = (db: AppDb, projectId: number) =>
  db.editor_projects_versions.where('projectId').equals(projectId);

function prune(db: AppDb, projectId: number): Promise<void> {
  return db.transaction(
    'rw',
    db.editor_projects,
    db.editor_projects_versions,
    async () => {
      const project = await db.editor_projects.get(projectId);
      if (!project) return;

      // One at a time: a backlog of large projects does not fit in memory.
      const times: VersionTime[] = [];
      await ofProject(db, projectId).each((version) => {
        times.push({
          id: version.id,
          time: version.updatedAt ?? version.createdAt,
        });
      });
      await db.editor_projects_versions.bulkDelete(
        versionsToDelete(times, project.currentVersionId),
      );
    },
  );
}

async function compressVersion(
  db: AppDb,
  projectId: number,
  versionId: number,
  compress: typeof compressData,
): Promise<void> {
  const isCurrent = async () =>
    (await db.editor_projects.get(projectId))?.currentVersionId === versionId;

  const read = await db.editor_projects_versions.get(versionId);
  if (!read || read.data instanceof Blob || (await isCurrent())) return;

  // Outside any transaction, which would close while the stream is awaited.
  const data = await compress(read.data as Project);

  await db.transaction(
    'rw',
    db.editor_projects,
    db.editor_projects_versions,
    async () => {
      const stored = await db.editor_projects_versions.get(versionId);
      // Written by another tab in the meantime: that data is newer.
      if (!stored || stored.version !== read.version) return;
      if (await isCurrent()) return;
      await db.editor_projects_versions.update(versionId, { data });
    },
  );
}

export async function maintainVersions(
  db: AppDb,
  projectId: number,
  compress = compressData,
): Promise<void> {
  await prune(db, projectId);
  const ids = await ofProject(db, projectId).primaryKeys();
  for (const id of ids) {
    await compressVersion(db, projectId, id as number, compress);
  }
}
