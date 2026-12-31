import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import {
  addImportedProject,
  checkImport,
  findByUuid,
  importIntoProject,
  parseProjectFile,
} from '~/lib/editor/fileImport';
import {
  LibraryError,
  StaleSaveError,
  createProject,
  deleteProject,
  openProject,
  saveVersion,
  updateDetails,
} from '~/lib/editor/library';
import { ImportError } from '~/lib/import/ImportError';
import { type FileStamp, toProjectFile } from '~/lib/import/project';
import { AppDb } from '~/lib/shared/db';
import type { Project } from '~/lib/types/v2';

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
});
afterEach(async () => {
  await db.delete();
});

const named = (name: string): Project => {
  const data = structuredClone(DefaultProject);
  data.content.objects['@default']!.name = name;
  return data;
};
const details = { name: 'From file', tags: [] };
const fileWith = (stamp: FileStamp, data = named('theirs'), of = details) =>
  parseProjectFile(toProjectFile(data, of, stamp));

const stored = async (id: number) => (await db.editor_projects.get(id))!;
const entries = (id: number) =>
  db.editor_projects_versions.where('projectId').equals(id).sortBy('id');
const pageName = (data: Project) => data.content.objects['@default']!.name;

/** A project at `revision`, saved now, and its uuid. */
const projectAt = async (revision: number) => {
  const id = await createProject(db, 'Mine');
  const { version, project } = await openProject(db, id);
  await db.editor_projects.update(id, { currentVersion: revision });
  await db.editor_projects_versions.update(version.id, { revision });
  return { id, uuid: project.uuid };
};
const past = new Date('2020-01-01T00:00:00Z');
const future = new Date('2099-01-01T00:00:00Z');

describe('library import', () => {
  it('refuses what is not JSON', async () => {
    await expect(parseProjectFile('nope')).rejects.toThrow(ImportError);
  });

  it('keeps uuid, revision and time for a new uuid', async () => {
    const stamp = { uuid: crypto.randomUUID(), revision: 7, savedAt: past };
    const id = await addImportedProject(db, await fileWith(stamp));

    expect(await stored(id)).toMatchObject({
      name: 'From file',
      uuid: stamp.uuid,
      currentVersion: 7,
    });
    expect(await entries(id)).toMatchObject([
      { revision: 7, savedAt: past, sealed: true, details },
    ]);
    expect((await findByUuid(db, stamp.uuid))!.id).toBe(id);
  });

  it('starts a file without a stamp at revision 1, unsealed', async () => {
    const id = await addImportedProject(db, await fileWith({}));

    expect((await stored(id)).uuid).toMatch(/^[0-9a-f-]{36}$/);
    const [entry] = await entries(id);
    expect(entry).toMatchObject({ revision: 1 });
    expect(entry).not.toHaveProperty('sealed');
  });

  it('gives a copy its own uuid, and refuses a taken one', async () => {
    const stamp = { uuid: crypto.randomUUID(), revision: 7, savedAt: past };
    const file = await fileWith(stamp);
    await addImportedProject(db, file);

    await expect(addImportedProject(db, file)).rejects.toThrow(LibraryError);
    const copy = await addImportedProject(db, file, { asCopy: true });

    expect((await stored(copy)).uuid).not.toBe(stamp.uuid);
    expect((await stored(copy)).currentVersion).toBe(7);
  });
});

describe('import into a project', () => {
  it('takes a higher revision from the file', async () => {
    const { id, uuid } = await projectAt(13);
    const file = await fileWith({ uuid, revision: 15, savedAt: future });

    expect(await checkImport(db, id, file)).toMatchObject({
      uuid: 'same',
      needsConfirm: false,
      nextRevision: 15,
    });
    const result = await importIntoProject(db, id, file);

    expect(result.project).toMatchObject({
      name: 'From file',
      currentVersion: 15,
    });
    expect(result.version).toMatchObject({ revision: 15, savedAt: future });
    expect(pageName((await openProject(db, id)).data)).toBe('theirs');
    const saved = await saveVersion(db, result.version, result.data, {
      forceNew: true,
    });
    expect(saved.revision).toBe(16);
  });

  it('numbers an older file current + 1 and asks first', async () => {
    const { id, uuid } = await projectAt(13);
    const file = await fileWith({ uuid, revision: 10, savedAt: past });

    expect(await checkImport(db, id, file)).toMatchObject({
      needsConfirm: true,
      nextRevision: 14,
      file: { name: 'From file', revision: 10, savedAt: past },
      current: { name: 'Mine', revision: 13 },
    });
    expect((await importIntoProject(db, id, file)).version.revision).toBe(14);
  });

  it.each([
    ['is older, though numbered higher', { revision: 20, savedAt: past }],
    ['is not numbered higher', { revision: 13, savedAt: future }],
    ['has neither number nor time', {}],
  ])('asks when the file %s', async (_, stamp) => {
    const { id, uuid } = await projectAt(13);
    const file = await fileWith({ uuid, ...stamp });

    expect((await checkImport(db, id, file)).needsConfirm).toBe(true);
  });

  it('asks before importing the same file again', async () => {
    const { id, uuid } = await projectAt(13);
    const file = await fileWith({ uuid, revision: 15, savedAt: future });
    await importIntoProject(db, id, file);

    expect((await checkImport(db, id, file)).needsConfirm).toBe(true);
  });

  it('keeps the current details for a file without a header', async () => {
    const id = await createProject(db, 'Mine');
    await updateDetails(db, id, { name: 'Mine', author: 'Ann', tags: ['x'] });
    const file = await parseProjectFile(JSON.stringify(named('theirs')));

    expect((await checkImport(db, id, file)).uuid).toBe('missing');
    const { project, version, data } = await importIntoProject(db, id, file);

    expect(project).toMatchObject({
      name: 'Mine',
      author: 'Ann',
      tags: ['x'],
    });
    expect(version.details).toEqual({
      name: 'Mine',
      author: 'Ann',
      tags: ['x'],
    });
    expect(pageName(data)).toBe('theirs');
  });

  it('is not overwritten by the next auto-save', async () => {
    const { id, uuid } = await projectAt(1);
    const file = await fileWith({ uuid, revision: 2, savedAt: future });
    const { version } = await importIntoProject(db, id, file);

    const saved = await saveVersion(db, version, named('edited'));

    expect(saved.id).not.toBe(version.id);
    expect(saved.revision).toBe(3);
  });

  it('refuses a mismatched uuid unless adopting it', async () => {
    const { id, uuid } = await projectAt(3);
    const other = crypto.randomUUID();
    const file = await fileWith({ uuid: other, revision: 4, savedAt: future });
    expect((await checkImport(db, id, file)).uuid).toBe('mismatch');
    const before = await stored(id);

    await expect(importIntoProject(db, id, file)).rejects.toThrow(LibraryError);
    expect(await stored(id)).toEqual(before);
    expect(before.uuid).toBe(uuid);
    expect(await entries(id)).toHaveLength(1);

    const adopted = await importIntoProject(db, id, file, { adoptUuid: true });
    expect(adopted.project.uuid).toBe(other);
  });

  it.each([false, true])(
    'refuses to adopt a uuid another project has (deleted: %s)',
    async (isDeleted) => {
      const mine = await projectAt(3);
      const other = await projectAt(3);
      if (isDeleted) await deleteProject(db, other.id);
      const file = await fileWith({ uuid: other.uuid, revision: 4 });

      await expect(
        importIntoProject(db, mine.id, file, { adoptUuid: true }),
      ).rejects.toThrow(LibraryError);
      expect((await stored(mine.id)).uuid).toBe(mine.uuid);
      expect(await entries(mine.id)).toHaveLength(1);
    },
  );

  it('refuses a deleted project, which can still be compared', async () => {
    const { id, uuid } = await projectAt(3);
    await deleteProject(db, id);
    const file = await fileWith({ uuid, revision: 4, savedAt: future });

    expect((await checkImport(db, id, file)).nextRevision).toBe(4);
    await expect(importIntoProject(db, id, file)).rejects.toThrow(LibraryError);
  });

  it('refuses to import over a change made elsewhere', async () => {
    const { id, uuid } = await projectAt(3);
    const mine = await openProject(db, id);
    await saveVersion(db, mine.version, named('elsewhere'));
    const file = await fileWith({ uuid, revision: 9, savedAt: future });

    await expect(
      importIntoProject(db, id, file, { current: mine.version }),
    ).rejects.toThrow(StaleSaveError);
  });
});
