import 'fake-indexeddb/auto';

import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';

import { AppDb } from '~/lib/shared/db';

let db: AppDb | undefined;
afterEach(async () => {
  await db?.delete();
});

/** The database as it was before projects had a uuid. */
const openVersion3 = async () => {
  const old = new Dexie('cyoa-editor');
  old.version(3).stores({
    viewer_builds: '++id, name',
    viewer_projects_cache: '++id, title',
    editor_projects: '++id, name',
    editor_projects_versions: '++id, projectId',
  });
  await old.open();
  return old;
};

describe('database upgrade to uuids', () => {
  it('gives every project a uuid and stamps the current entry', async () => {
    const old = await openVersion3();
    const at = new Date('2026-01-01T10:00:00Z');
    const later = new Date('2026-01-02T10:00:00Z');
    const common = { tags: [], createdAt: at, updatedAt: at };
    await old.table('editor_projects').bulkAdd([
      {
        ...common,
        id: 1,
        name: 'A',
        author: 'Ann',
        currentVersion: 4,
        currentVersionId: 2,
      },
      { ...common, id: 2, name: 'B', currentVersion: 1, deleted: true },
    ]);
    await old.table('editor_projects_versions').bulkAdd([
      { id: 1, projectId: 1, data: {}, createdAt: at },
      { id: 2, projectId: 1, data: {}, createdAt: at, updatedAt: later },
    ]);
    old.close();

    db = new AppDb();
    const a = (await db.editor_projects.get(1))!;
    const b = (await db.editor_projects.get(2))!;
    const older = (await db.editor_projects_versions.get(1))!;
    const current = (await db.editor_projects_versions.get(2))!;

    expect(a.uuid).toMatch(/^[0-9a-f-]{36}$/);
    expect(b.uuid).toMatch(/^[0-9a-f-]{36}$/);
    expect(b.uuid).not.toBe(a.uuid);
    expect(current.revision).toBe(4);
    expect(current.details).toEqual({ name: 'A', author: 'Ann', tags: [] });
    expect(current.savedAt).toEqual(later);
    expect(older).not.toHaveProperty('revision');
    expect(older).not.toHaveProperty('details');
  });
});

describe('database upgrade of an incomplete project', () => {
  it('does not fail on a project without tags', async () => {
    const old = await openVersion3();
    const at = new Date();
    await old.table('editor_projects').add({
      id: 1,
      name: 'Old',
      currentVersion: 1,
      currentVersionId: 1,
      createdAt: at,
      updatedAt: at,
    });
    await old
      .table('editor_projects_versions')
      .add({ id: 1, projectId: 1, data: {}, createdAt: at });
    old.close();

    db = new AppDb();
    const current = await db.editor_projects_versions.get(1);

    expect(current!.details).toEqual({ name: 'Old', tags: [] });
  });
});
