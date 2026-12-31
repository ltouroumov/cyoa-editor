/** What the library screen does with stored projects. */
import { format, isSameDay, subDays } from 'date-fns';
import { equals, isNil } from 'ramda';

import { DefaultProject } from '~/lib/editor/defaults';
import { countContent, readVersionData } from '~/lib/editor/versionData';
import { ImportError } from '~/lib/import/ImportError';
import { importProject, toProjectFile } from '~/lib/import/project';
import { upgradeProject } from '~/lib/import/upgrade';
import type { ImportWarning } from '~/lib/import/warnings';
import { copyData } from '~/lib/shared/copy';
import type { AppDb } from '~/lib/shared/db';
import { cleanDetails } from '~/lib/shared/projectDetails';
import type {
  EditorProject,
  EditorProjectVersion,
  ProjectDetails,
  VersionCounts,
} from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';

/** A library action that cannot be done, with a message for the user. */
export class LibraryError extends Error {}

/** The save would overwrite a change the saved data has not seen. */
export class StaleSaveError extends LibraryError {
  constructor() {
    super('This project changed somewhere else.');
  }
}

/** A save updates the current version while it is younger than this. */
export const VERSION_WINDOW_SECS = 300;

type NewProject = Omit<EditorProject, 'id'>;

/** A history entry about to be added. */
type NewVersion = Omit<
  EditorProjectVersion,
  'id' | 'createdAt' | 'updatedAt' | 'version'
>;

export const writing = <T>(db: AppDb, work: () => Promise<T>): Promise<T> =>
  db.transaction(
    'rw',
    db.editor_projects,
    db.editor_projects_versions,
    work,
  ) as Promise<T>;

/** `data` must be plain: IndexedDB cannot store reactive proxies. */
export async function addVersion(
  db: AppDb,
  entry: NewVersion,
): Promise<EditorProjectVersion> {
  const version = { ...entry, createdAt: new Date(), version: 1 };
  const id = (await db.editor_projects_versions.add(version))!;
  return { ...version, id };
}

/** An entry for data that is saved now. */
const savedNow = (
  data: Project,
  details: ProjectDetails,
  revision: number,
): Omit<NewVersion, 'projectId'> => ({
  data,
  counts: countContent(data),
  details: cleanDetails(details),
  revision,
  savedAt: new Date(),
});

/** Every key, as Dexie removes a property that is set to `undefined`. */
const detailKeys = ({
  name,
  tags,
  author,
  version,
  description,
}: ProjectDetails) => ({ name, tags, author, version, description });

/** A project and its first entry, or neither. */
export const addProject = (
  db: AppDb,
  project: NewProject,
  entry: Omit<NewVersion, 'projectId'>,
): Promise<number> =>
  writing(db, async () => {
    const projectId = (await db.editor_projects.add(project))!;
    const version = await addVersion(db, { ...entry, projectId });
    await db.editor_projects.update(projectId, {
      currentVersionId: version.id,
    });
    return projectId;
  });

export const newProject = (details: ProjectDetails): NewProject => ({
  ...details,
  uuid: crypto.randomUUID(),
  currentVersion: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
});

export async function findProject(db: AppDb, projectId: number) {
  const project = await db.editor_projects.get(projectId);
  if (!project || project.deleted) {
    throw new LibraryError('This project no longer exists.');
  }
  return project;
}

async function findVersion(db: AppDb, versionId: number) {
  const version = await db.editor_projects_versions.get(versionId);
  if (!version) {
    throw new LibraryError('The saved data of this project is missing.');
  }
  return version;
}

export async function createProject(db: AppDb, name: string): Promise<number> {
  const trimmed = name.trim();
  if (!trimmed) throw new LibraryError('A project needs a name.');

  const details = { name: trimmed, tags: [] };
  return addProject(
    db,
    newProject(details),
    savedNow(copyData(DefaultProject), details, 1),
  );
}

export async function importProjectFile(
  db: AppDb,
  text: string,
): Promise<{ projectId: number; warnings: ImportWarning[] }> {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new ImportError('Not a JSON file');
  }
  const { details, data, warnings } = await importProject(input);
  const name = details.name || 'Imported Project';
  const projectId = await addProject(
    db,
    newProject({ ...details, name }),
    savedNow(data, { ...details, name }, 1),
  );
  return { projectId, warnings };
}

/** Stored data as a current project, or why it cannot be one. */
async function readData(stored: unknown): Promise<Project> {
  const unreadable = 'The saved data of this project cannot be read.';
  let data: Project;
  try {
    data = upgradeProject(await readVersionData(stored));
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new LibraryError(unreadable);
  }
  if (!data?.content?.objects || !data.config) {
    throw new LibraryError(unreadable);
  }
  return data;
}

/** A version that is not stored, so a save from it is refused. */
const unstoredVersion = (
  projectId: number,
  data: Project,
): EditorProjectVersion => ({
  id: 0,
  projectId,
  data: copyData(data),
  createdAt: new Date(),
  version: 1,
  counts: countContent(data),
});

/**
 * With `write: false` nothing is stored, for a tab that only reads. `claim` is
 * for a tab that takes over: it marks the version in the transaction that
 * reads it, so a save by the tab that wrote before is either in what is read,
 * or refused. Nothing is stored if `claim` says that the takeover no longer
 * stands: the tab that took over since then would have its saves refused.
 */
export async function openProject(
  db: AppDb,
  projectId: number,
  { write, claim }: { write: boolean; claim?: () => boolean } = { write: true },
): Promise<{
  project: EditorProject;
  version: EditorProjectVersion;
  data: Project;
}> {
  const readCurrent = async () => {
    const project = await findProject(db, projectId);
    // From here on, a tab that takes over waits for this transaction.
    if (write && claim && !claim()) {
      throw new LibraryError('Another tab took over this project.');
    }
    let version: EditorProjectVersion;
    if (!isNil(project.currentVersionId)) {
      version = await findVersion(db, project.currentVersionId);
      if (write && claim) {
        version.version = (version.version ?? 0) + 1;
        await db.editor_projects_versions.update(version.id, {
          version: version.version,
        });
      }
    } else if (write) {
      version = await addVersion(db, {
        projectId,
        ...savedNow(copyData(DefaultProject), project, project.currentVersion),
      });
      await db.editor_projects.update(projectId, {
        currentVersionId: version.id,
      });
    } else {
      version = unstoredVersion(projectId, DefaultProject);
    }
    return { project, version };
  };
  const { project, version } = write
    ? await writing(db, readCurrent)
    : await readCurrent();

  return { project, version, data: await readData(version.data) };
}

async function updateVersion(
  db: AppDb,
  current: EditorProjectVersion,
  data: Project,
  now: Date,
): Promise<EditorProjectVersion> {
  const version = (current.version ?? 0) + 1;
  const counts = countContent(data);
  const savedAt = now;
  // Dexie does not fail when there is nothing to update.
  const updated = await db.editor_projects_versions.update(current.id, {
    data,
    updatedAt: now,
    savedAt,
    version,
    counts,
  });
  if (!updated) {
    throw new LibraryError('The saved data of this project is missing.');
  }
  return { ...current, updatedAt: now, savedAt, version, counts };
}

/** Refuses to go on if `current` is no longer what is stored. */
export async function checkCurrent(
  db: AppDb,
  project: EditorProject,
  current: EditorProjectVersion,
): Promise<EditorProjectVersion> {
  const stored = await findVersion(db, current.id);
  // Two writers can reach the same counter, so the time is compared too.
  if (
    project.currentVersionId !== current.id ||
    stored.version !== current.version ||
    stored.updatedAt?.getTime() !== current.updatedAt?.getTime()
  ) {
    throw new StaleSaveError();
  }
  return stored;
}

export function saveVersion(
  db: AppDb,
  current: EditorProjectVersion,
  data: Project,
  options?: { forceNew?: boolean },
): Promise<EditorProjectVersion> {
  // Copied before the transaction: IndexedDB cannot store reactive proxies.
  const copy = copyData(data);
  const now = new Date();
  const age = now.getTime() - current.createdAt.getTime();
  const isNew = options?.forceNew || age >= VERSION_WINDOW_SECS * 1000;

  return writing(db, async () => {
    const { projectId } = current;
    const project = await findProject(db, projectId);
    // Read here: another tab may have sealed the entry since it was opened.
    const { sealed } = await checkCurrent(db, project, current);
    const isAdded = isNew || sealed;

    const revision = project.currentVersion + (isAdded ? 1 : 0);
    const saved = isAdded
      ? await addVersion(db, {
          projectId,
          ...savedNow(copy, project, revision),
        })
      : await updateVersion(db, current, copy, now);

    await db.editor_projects.update(projectId, {
      updatedAt: now,
      currentVersionId: saved.id,
      currentVersion: revision,
    });
    return saved;
  });
}

/**
 * Stores edited details as a new revision of the same data. `current` is the
 * version this tab has open, if any. No `version`: nothing had changed.
 */
export function updateDetails(
  db: AppDb,
  projectId: number,
  details: ProjectDetails,
  current?: EditorProjectVersion,
): Promise<{ project: EditorProject; version?: EditorProjectVersion }> {
  const cleaned = cleanDetails(details);
  if (!cleaned.name) {
    return Promise.reject(new LibraryError('A project needs a name.'));
  }

  return writing(db, async () => {
    const project = await findProject(db, projectId);
    if (current) await checkCurrent(db, project, current);
    if (equals(cleanDetails(project), cleaned)) return { project };

    // Copied as stored: the data is not changed, so it is not read.
    const stored = isNil(project.currentVersionId)
      ? savedNow(copyData(DefaultProject), cleaned, 1)
      : await findVersion(db, project.currentVersionId);
    const revision = project.currentVersion + 1;
    const version = await addVersion(db, {
      projectId,
      data: stored.data,
      counts: stored.counts,
      details: cleaned,
      revision,
      savedAt: new Date(),
    });
    await db.editor_projects.update(projectId, {
      ...detailKeys(cleaned),
      updatedAt: version.createdAt,
      currentVersionId: version.id,
      currentVersion: revision,
    });
    return { project: await findProject(db, projectId), version };
  });
}

export async function cloneProject(
  db: AppDb,
  projectId: number,
): Promise<number> {
  const source = await findProject(db, projectId);
  // Read before writing: a transaction closes while a stream is awaited.
  const data = isNil(source.currentVersionId)
    ? DefaultProject
    : await readData((await findVersion(db, source.currentVersionId)).data);

  const details = {
    ...cleanDetails(source),
    name: `${source.name} (copy)`,
  };
  return addProject(db, newProject(details), savedNow(data, details, 1));
}

export async function deleteProject(
  db: AppDb,
  projectId: number,
): Promise<void> {
  await db.editor_projects.update(projectId, {
    deleted: true,
    deletedAt: new Date(),
  });
}

/** Removes the deletion mark; versions and details were never touched. */
export function restoreProject(db: AppDb, projectId: number): Promise<void> {
  return writing(db, async () => {
    // `update` also returns 0 when there is nothing to change.
    if (!(await db.editor_projects.get(projectId))) {
      throw new LibraryError('This project no longer exists.');
    }
    await db.editor_projects.update(projectId, {
      deleted: undefined,
      deletedAt: undefined,
    });
  });
}

export function listProjects(
  db: AppDb,
  { includeDeleted = false } = {},
): Promise<EditorProject[]> {
  return db.editor_projects
    .filter((project) => includeDeleted || !project.deleted)
    .toArray();
}

export function matchProjects(
  projects: EditorProject[],
  search: string,
  showDeleted = false,
): EditorProject[] {
  const needle = search.toLowerCase();
  return projects.filter(
    (project) =>
      (showDeleted || !project.deleted) &&
      project.name.toLowerCase().includes(needle),
  );
}

export function exportFileName(
  name: string,
  revision: number,
  savedAt: Date,
): string {
  const base = name
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .trim()
    .replace(/ +/g, '-');
  const time = format(savedAt, 'yyyy-MM-dd_HHmm');
  return `${base || 'project'}_r${revision}_${time}.json`;
}

/** Seals the exported entry, so that the file's revision keeps its content. */
export async function exportProject(
  db: AppDb,
  projectId: number,
): Promise<{ fileName: string; content: string }> {
  // Not `openProject`: a deleted project can be exported too. One transaction,
  // so that no save slips in between reading the data and sealing it.
  const { project, entry } = await writing(db, async () => {
    const project = await db.editor_projects.get(projectId);
    if (!project) throw new LibraryError('This project no longer exists.');
    if (isNil(project.currentVersionId)) return { project, entry: undefined };
    const entry = await findVersion(db, project.currentVersionId);
    await db.editor_projects_versions.update(entry.id, { sealed: true });
    return { project, entry };
  });

  const data = await readData(entry ? entry.data : DefaultProject);
  const details = entry?.details ?? project;
  const revision = entry?.revision ?? project.currentVersion;
  const savedAt = entry?.savedAt ?? entry?.updatedAt ?? project.updatedAt;
  return {
    fileName: exportFileName(details.name, revision, savedAt),
    content: toProjectFile(data, details, {
      uuid: project.uuid,
      revision,
      savedAt,
    }),
  };
}

export type VersionEntry = {
  id: number;
  savedAt: Date;
  revision?: number;
  counts?: VersionCounts;
  isCurrent: boolean;
};

/** A project's saved versions, newest first, without their data. */
export async function listVersions(
  db: AppDb,
  projectId: number,
): Promise<VersionEntry[]> {
  const { currentVersionId } = await findProject(db, projectId);
  const ids = await db.editor_projects_versions
    .where('projectId')
    .equals(projectId)
    .primaryKeys();
  const entries: VersionEntry[] = [];
  // One at a time: large uncompressed versions do not all fit in memory.
  for (const id of ids) {
    const version = await db.editor_projects_versions.get(id as number);
    if (!version) continue;
    entries.push({
      id: version.id,
      savedAt: version.updatedAt ?? version.createdAt,
      revision: version.revision,
      counts: version.counts,
      isCurrent: version.id === currentVersionId,
    });
  }
  return entries.sort(
    (a, b) => b.savedAt.getTime() - a.savedAt.getTime() || b.id - a.id,
  );
}

/**
 * Adds a new current version holding an older one's data. `current` is the
 * version this tab has open, if any; refused when it is no longer the latest.
 */
export async function restoreVersion(
  db: AppDb,
  projectId: number,
  versionId: number,
  current?: EditorProjectVersion,
): Promise<{
  project: EditorProject;
  version: EditorProjectVersion;
  data: Project;
}> {
  await findProject(db, projectId);
  const source = await db.editor_projects_versions.get(versionId);
  if (source?.projectId !== projectId) {
    throw new LibraryError('This version no longer exists.');
  }
  // Read before writing: a transaction closes while a stream is awaited.
  const data = await readData(source.data);

  return writing(db, async () => {
    const before = await findProject(db, projectId);
    if (current) await checkCurrent(db, before, current);
    const details = source.details ?? cleanDetails(before);
    const revision = before.currentVersion + 1;
    const version = await addVersion(db, {
      projectId,
      ...savedNow(data, details, revision),
    });
    await db.editor_projects.update(projectId, {
      ...detailKeys(details),
      updatedAt: version.createdAt,
      currentVersionId: version.id,
      currentVersion: revision,
    });
    const project = await findProject(db, projectId);
    return { project, version, data };
  });
}

/** Splits an ordered list into local days, labelled for reading. */
export function groupByDay(
  versions: VersionEntry[],
  now: Date,
): { label: string; versions: VersionEntry[] }[] {
  const label = (date: Date) => {
    if (isSameDay(date, now)) return 'Today';
    if (isSameDay(date, subDays(now, 1))) return 'Yesterday';
    return format(date, 'yyyy-MM-dd');
  };
  const groups: { label: string; versions: VersionEntry[] }[] = [];
  for (const version of versions) {
    const name = label(version.savedAt);
    const last = groups.at(-1);
    if (last?.label === name) last.versions.push(version);
    else groups.push({ label: name, versions: [version] });
  }
  return groups;
}
