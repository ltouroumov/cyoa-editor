import 'fake-indexeddb/auto';

import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { parseProjectFile } from '~/lib/editor/fileImport';
import { exportProject } from '~/lib/editor/library';
import { AppDb } from '~/lib/shared/db';

let db: AppDb | undefined;
afterEach(async () => {
  await db?.delete();
});

/** A project as stored by an earlier schema, with what old builds wrote. */
const storedBy = async (version: 3 | 4, project: Record<string, unknown>) => {
  const old = new Dexie('cyoa-editor');
  old.version(version).stores({
    viewer_builds: '++id, name',
    viewer_projects_cache: '++id, title',
    editor_projects: version === 3 ? '++id, name' : '++id, name, &uuid',
    editor_projects_versions: '++id, projectId',
  });
  await old.open();
  const at = new Date();
  await old.table('editor_projects').add({
    id: 1,
    name: 'Old',
    tags: [],
    currentVersionId: 1,
    createdAt: at,
    updatedAt: at,
    ...project,
  });
  await old
    .table('editor_projects_versions')
    .add({ id: 1, projectId: 1, data: DefaultProject, createdAt: at });
  old.close();
};

const exportedRevision = async () => {
  db = new AppDb();
  const file = await exportProject(db, 1);
  expect(file.fileName).toContain('_r1_');
  return (await parseProjectFile(file.content)).stamp.revision;
};

describe('export of a project from an older build', () => {
  it.each([{ currentVersion: 0 }, {}])(
    'can be imported again, stored with %o',
    async (project) => {
      await storedBy(3, project);
      expect(await exportedRevision()).toBe(1);
    },
  );

  it('is repaired after an upgrade that kept a bad revision', async () => {
    await storedBy(4, {
      uuid: '6f1c1d6e-1f0a-4f6e-9a57-2a0f4f6c2b11',
      currentVersion: Number.NaN,
    });
    expect(await exportedRevision()).toBe(1);
  });
});
