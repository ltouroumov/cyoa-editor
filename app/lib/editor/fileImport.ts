/** Brings a downloaded file into the library, or into a project in it. */
import { isNil } from 'ramda';

import {
  LibraryError,
  addProject,
  addVersion,
  checkCurrent,
  detailKeys,
  findProject,
  newProject,
  writing,
} from '~/lib/editor/library';
import { countContent } from '~/lib/editor/versionData';
import { ImportError } from '~/lib/import/ImportError';
import { type ImportResult, importProject } from '~/lib/import/project';
import { copyData } from '~/lib/shared/copy';
import type { AppDb } from '~/lib/shared/db';
import { cleanDetails } from '~/lib/shared/projectDetails';
import type {
  EditorProject,
  EditorProjectVersion,
} from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';

export async function parseProjectFile(text: string): Promise<ImportResult> {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new ImportError('Not a JSON file');
  }
  return importProject(input);
}

/** The project a file belongs to, deleted ones included. */
export async function findByUuid(
  db: AppDb,
  uuid: string | undefined,
): Promise<EditorProject | undefined> {
  return uuid
    ? db.editor_projects.where('uuid').equals(uuid).first()
    : undefined;
}

/** Adds a file as a project. `asCopy`: as another one than the file's. */
export async function addImportedProject(
  db: AppDb,
  file: ImportResult,
  { asCopy = false } = {},
): Promise<number> {
  const name = file.details.name || 'Imported Project';
  const details = cleanDetails({ ...file.details, name });
  // The caller's may be reactive, which IndexedDB cannot store.
  const data = copyData(file.data);
  const uuid = asCopy ? undefined : file.stamp.uuid;
  const { revision = 1, savedAt = new Date() } = file.stamp;

  return writing(db, async () => {
    if (await findByUuid(db, uuid)) {
      throw new LibraryError('This project is already in the library.');
    }
    const project = newProject(details);
    return addProject(
      db,
      { ...project, uuid: uuid ?? project.uuid, currentVersion: revision },
      {
        data,
        counts: countContent(data),
        details,
        revision,
        savedAt,
        // A numbered file holds this revision already.
        ...(file.stamp.revision ? { sealed: true } : {}),
      },
    );
  });
}

export type ImportCheck = {
  uuid: 'same' | 'mismatch' | 'missing';
  file: { name?: string; revision?: number; savedAt?: Date };
  current: { name: string; revision: number; savedAt: Date };
  /** The file may be older than the project. `uuid` is not part of this. */
  needsConfirm: boolean;
  nextRevision: number;
};

/** A higher number in the file carries over; otherwise the count goes on. */
const nextRevision = (file: number | undefined, current: number) =>
  file !== undefined && file > current ? file : current + 1;

const compareUuid = (
  file: string | undefined,
  project: string,
): ImportCheck['uuid'] => {
  if (!file) return 'missing';
  return file === project ? 'same' : 'mismatch';
};

/** How a file compares with a project. Nothing is written. */
export async function checkImport(
  db: AppDb,
  projectId: number,
  file: ImportResult,
): Promise<ImportCheck> {
  const project = await db.editor_projects.get(projectId);
  if (!project) throw new LibraryError('This project no longer exists.');
  const entry = isNil(project.currentVersionId)
    ? undefined
    : await db.editor_projects_versions.get(project.currentVersionId);
  const current = {
    name: project.name,
    revision: project.currentVersion,
    savedAt: entry?.savedAt ?? entry?.updatedAt ?? project.updatedAt,
  };

  const { uuid, revision, savedAt } = file.stamp;
  const isOlder = !!savedAt && savedAt < current.savedAt;
  const isNotHigher = revision !== undefined && revision <= current.revision;
  const isUnknown = revision === undefined && !savedAt;

  return {
    uuid: compareUuid(uuid, project.uuid),
    file: {
      name: file.hasHeader ? file.details.name : undefined,
      revision,
      savedAt,
    },
    current,
    needsConfirm: isOlder || isNotHigher || isUnknown,
    nextRevision: nextRevision(revision, current.revision),
  };
}

/**
 * Adds the file as a new current revision. `current` is the version this tab
 * has open, if any. `adoptUuid`: take the file's uuid if it differs.
 */
export async function importIntoProject(
  db: AppDb,
  projectId: number,
  file: ImportResult,
  {
    current,
    adoptUuid = false,
  }: { current?: EditorProjectVersion; adoptUuid?: boolean } = {},
): Promise<{
  project: EditorProject;
  version: EditorProjectVersion;
  data: Project;
}> {
  const data = copyData(file.data);

  return writing(db, async () => {
    const before = await findProject(db, projectId);
    if (current) await checkCurrent(db, before, current);

    let { uuid } = before;
    if (compareUuid(file.stamp.uuid, uuid) === 'mismatch') {
      if (!adoptUuid) {
        throw new LibraryError('This file belongs to another project.');
      }
      if (await findByUuid(db, file.stamp.uuid)) {
        throw new LibraryError(
          "Another project in the library already has this file's ID.",
        );
      }
      uuid = file.stamp.uuid!;
    }

    // A file that says nothing about the project leaves its details.
    const details = cleanDetails(
      file.hasHeader
        ? { ...file.details, name: file.details.name || before.name }
        : before,
    );
    const revision = nextRevision(file.stamp.revision, before.currentVersion);
    const version = await addVersion(db, {
      projectId,
      data,
      counts: countContent(data),
      details,
      revision,
      savedAt: file.stamp.savedAt ?? new Date(),
      sealed: true,
    });
    await db.editor_projects.update(projectId, {
      ...detailKeys(details),
      uuid,
      updatedAt: version.createdAt,
      currentVersionId: version.id,
      currentVersion: revision,
    });
    return { project: await findProject(db, projectId), version, data };
  });
}
