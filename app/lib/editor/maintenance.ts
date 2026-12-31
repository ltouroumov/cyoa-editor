/** Prunes, counts and compresses project versions. Run in a worker. */
import {
  type VersionTime,
  deletedKeepCount,
  versionsBeyondLatest,
  versionsToDelete,
} from '~/lib/editor/retention';
import {
  compressData,
  countContent,
  readVersionData,
} from '~/lib/editor/versionData';
import { upgradeProject } from '~/lib/import/upgrade';
import type { AppDb } from '~/lib/shared/db';
import type { Project } from '~/lib/types/v2';

const ofProject = (db: AppDb, projectId: number) =>
  db.editor_projects_versions.where('projectId').equals(projectId);

/**
 * Read outside any write transaction, which would hold up saves, and one at a
 * time: a backlog of large projects does not fit in memory.
 */
async function versionTimes(
  db: AppDb,
  projectId: number,
): Promise<VersionTime[]> {
  const times: VersionTime[] = [];
  for (const id of await ofProject(db, projectId).primaryKeys()) {
    const version = await db.editor_projects_versions.get(id as number);
    if (!version) continue;
    times.push({
      id: version.id,
      time: version.updatedAt ?? version.createdAt,
    });
  }
  return times;
}

async function prune(db: AppDb, projectId: number): Promise<void> {
  const times = await versionTimes(db, projectId);

  await db.transaction(
    'rw',
    db.editor_projects,
    db.editor_projects_versions,
    async () => {
      const project = await db.editor_projects.get(projectId);
      if (!project) return;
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
      // Written by another tab in the meantime: that data is newer. Two tabs
      // can write the same counter, so the time is compared too.
      if (!stored || stored.version !== read.version) return;
      if (stored.updatedAt?.getTime() !== read.updatedAt?.getTime()) return;
      if (await isCurrent()) return;
      await db.editor_projects_versions.update(versionId, { data });
    },
  );
}

async function countVersion(
  db: AppDb,
  versionId: number,
  count: typeof countContent,
): Promise<void> {
  const read = await db.editor_projects_versions.get(versionId);
  if (!read || read.counts) return;

  const counts = count(upgradeProject(await readVersionData(read.data)));

  await db.transaction('rw', db.editor_projects_versions, async () => {
    const stored = await db.editor_projects_versions.get(versionId);
    // Written in the meantime: these counts are of older data.
    if (!stored || stored.version !== read.version) return;
    if (stored.updatedAt?.getTime() !== read.updatedAt?.getTime()) return;
    await db.editor_projects_versions.update(versionId, { counts });
  });
}

/** Counts the versions saved without counts, the newest first. */
export async function countVersions(
  db: AppDb,
  projectId: number,
  count = countContent,
): Promise<void> {
  const ids = await ofProject(db, projectId).primaryKeys();
  for (const id of ids.reverse()) {
    try {
      await countVersion(db, id as number, count);
    } catch (error) {
      console.error(`Could not count version ${String(id)}`, error);
    }
  }
}

export async function maintainVersions(
  db: AppDb,
  projectId: number,
  compress = compressData,
): Promise<void> {
  await prune(db, projectId);
  // Before compressing, so that new data is not decompressed again.
  await countVersions(db, projectId);
  const ids = await ofProject(db, projectId).primaryKeys();
  for (const id of ids) {
    await compressVersion(db, projectId, id as number, compress);
  }
}

const ageOf = (deletedAt: Date, now: Date) =>
  now.getTime() - deletedAt.getTime();

async function sweepProject(
  db: AppDb,
  projectId: number,
  now: Date,
): Promise<void> {
  // Times are only read when the age will need them.
  let times: VersionTime[] = [];
  const found = await db.editor_projects.get(projectId);
  if (found?.deletedAt) {
    const count = deletedKeepCount(ageOf(found.deletedAt, now));
    if (count > 0 && (await ofProject(db, projectId).count()) > count) {
      times = await versionTimes(db, projectId);
    }
  }

  await db.transaction(
    'rw',
    db.editor_projects,
    db.editor_projects_versions,
    async () => {
      // Read again: it may have been restored, perhaps in another tab.
      const project = await db.editor_projects.get(projectId);
      if (!project?.deleted) return;
      if (!project.deletedAt) {
        await db.editor_projects.update(projectId, { deletedAt: now });
        return;
      }

      const count = deletedKeepCount(ageOf(project.deletedAt, now));
      if (count === 0) {
        await db.editor_projects_versions.bulkDelete(
          await ofProject(db, projectId).primaryKeys(),
        );
        await db.editor_projects.delete(projectId);
      } else {
        await db.editor_projects_versions.bulkDelete(
          versionsBeyondLatest(times, count, project.currentVersionId),
        );
      }
    },
  );
}

/** Prunes, and in the end removes, deleted projects, one at a time. */
export async function sweepDeletedProjects(
  db: AppDb,
  now = new Date(),
): Promise<void> {
  const ids = await db.editor_projects
    .filter((project) => project.deleted === true)
    .primaryKeys();
  for (const id of ids) {
    try {
      await sweepProject(db, id as number, now);
    } catch (error) {
      console.error(`Could not sweep project ${String(id)}`, error);
    }
  }
}
