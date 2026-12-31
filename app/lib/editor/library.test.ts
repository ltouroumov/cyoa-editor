import 'fake-indexeddb/auto';

import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { DefaultProject } from '~/lib/editor/defaults';
import { addImportedProject, parseProjectFile } from '~/lib/editor/fileImport';
import {
  LibraryError,
  StaleSaveError,
  cloneProject,
  createProject,
  deleteProject,
  exportFileName,
  exportProject,
  groupByDay,
  listProjects,
  listVersions,
  matchProjects,
  openProject,
  restoreProject,
  restoreVersion,
  saveVersion,
  updateDetails,
} from '~/lib/editor/library';
import { compressData } from '~/lib/editor/versionData';
import { ImportError } from '~/lib/import/ImportError';
import { AppDb } from '~/lib/shared/db';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
});
afterEach(async () => {
  vi.useRealTimers();
  await db.delete();
});

/** Imports a file into the library as a project of its own. */
const importProjectFile = async (database: AppDb, text: string) => {
  const file = await parseProjectFile(text);
  const projectId = await addImportedProject(database, file, { asCopy: true });
  return { projectId, warnings: file.warnings };
};

const rename = (data: Project, name: string): Project => {
  const next = structuredClone(data);
  next.content.objects['@default']!.name = name;
  return next;
};

describe('editor library', () => {
  it('opens for reading without writing anything', async () => {
    const id = (await db.editor_projects.add({
      name: 'Bare',
      uuid: crypto.randomUUID(),
      tags: [],
      currentVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    }))!;
    const { data, version } = await openProject(db, id, { write: false });
    expect(data).toEqual(DefaultProject);
    expect(version.id).toBe(0);
    expect(await db.editor_projects_versions.count()).toBe(0);
  });

  it('creates a project that opens with the default content', async () => {
    const id = await createProject(db, '  Worm  ');
    const { project, data } = await openProject(db, id);
    expect(project.name).toBe('Worm');
    expect(data).toEqual(DefaultProject);
  });

  it('stores counts with every write of a version', async () => {
    const id = await createProject(db, 'A');
    const { version } = await openProject(db, id);
    const stored = async (versionId: number) =>
      (await db.editor_projects_versions.get(versionId))!.counts;
    expect(await stored(version.id)).toEqual({ pages: 1, choices: 0 });

    const data = structuredClone(DefaultProject);
    data.content.objects['p'] = { id: 'p', type: 'page', name: 'P' } as any;
    data.content.children['@root']!.push({ id: 'p' });
    const updated = await saveVersion(db, version, data);
    expect(updated.id).toBe(version.id);
    expect(await stored(version.id)).toEqual({ pages: 2, choices: 0 });

    const added = await saveVersion(db, updated, DefaultProject, {
      forceNew: true,
    });
    expect(await stored(added.id)).toEqual({ pages: 1, choices: 0 });
  });

  it('rejects a blank name', async () => {
    await expect(createProject(db, '   ')).rejects.toThrow(LibraryError);
    expect(await db.editor_projects.count()).toBe(0);
  });

  it('leaves nothing behind when a file cannot be read', async () => {
    for (const text of ['', 'not json', '{"hello":1}']) {
      await expect(importProjectFile(db, text)).rejects.toThrow(ImportError);
    }
    expect(await db.editor_projects.count()).toBe(0);
    expect(await db.editor_projects_versions.count()).toBe(0);
  });

  it('takes only the name from a file header', async () => {
    const first = await createProject(db, 'Kept');
    const file = JSON.parse((await exportProject(db, first)).content);
    file.$project = { name: 'Other', currentVersionId: first, deleted: true };
    const { projectId } = await importProjectFile(db, JSON.stringify(file));
    expect(projectId).not.toBe(first);
    expect((await listProjects(db)).map((p) => p.name)).toEqual([
      'Kept',
      'Other',
    ]);
  });

  it('ignores bad values in a file header', async () => {
    const source = await createProject(db, 'A');
    const file = JSON.parse((await exportProject(db, source)).content);
    file.$project = {
      name: '   ',
      currentVersion: 'x',
      createdAt: 'x',
      updatedAt: 'garbage',
    };
    const { projectId } = await importProjectFile(db, JSON.stringify(file));
    const { project } = await openProject(db, projectId);
    expect(project.name).toBe('Imported Project');
    expect(project.tags).toEqual([]);
    expect(project.currentVersion).toBe(1);
    expect(project.createdAt).toBeInstanceOf(Date);
    expect(project.updatedAt).toBeInstanceOf(Date);
  });

  it.each([
    ['no data', undefined],
    ['data that is not a project', { hello: 1 }],
    ['an old project without config', { content: { objects: {} } }],
  ])('says why it cannot open %s', async (_, data: any) => {
    const id = await createProject(db, 'A');
    const { version } = await openProject(db, id);
    await db.editor_projects_versions.put({ ...version, data });
    await expect(openProject(db, id)).rejects.toThrow(LibraryError);
  });

  it('imports a V1 sample', async () => {
    const text = readFileSync('docs/samples/layout-test.json', 'utf8');
    const { projectId } = await importProjectFile(db, text);
    expect((await openProject(db, projectId)).data.formatVersion).toBe(2);
  });

  it('updates a recent version, and makes a new one when old or forced', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);

    vi.setSystemTime(new Date('2026-01-01T10:04:00Z'));
    const same = await saveVersion(db, version, rename(data, 'one'));
    expect(same.id).toBe(version.id);

    vi.setSystemTime(new Date('2026-01-01T10:06:00Z'));
    const next = await saveVersion(db, same, rename(data, 'two'));
    expect(next.id).not.toBe(same.id);

    const forced = await saveVersion(db, next, rename(data, 'three'), {
      forceNew: true,
    });
    expect(forced.id).not.toBe(next.id);

    const opened = await openProject(db, id);
    expect(opened.data.content.objects['@default']!.name).toBe('three');
    expect(opened.project.updatedAt).toEqual(new Date('2026-01-01T10:06:00Z'));
  });

  it('fails to save over a version that is gone', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    await db.editor_projects_versions.delete(version.id);
    await expect(saveVersion(db, version, data)).rejects.toThrow(LibraryError);
  });

  it('refuses a save over a change made elsewhere in the same version', async () => {
    const id = await createProject(db, 'A');
    const first = await openProject(db, id);
    const second = await openProject(db, id);
    await saveVersion(db, first.version, rename(first.data, 'first'));

    await expect(
      saveVersion(db, second.version, rename(second.data, 'second')),
    ).rejects.toThrow(StaleSaveError);
    const { data } = await openProject(db, id);
    expect(data.content.objects['@default']!.name).toBe('first');
  });

  it('refuses what an older writer saves or restores after a claim', async () => {
    const id = await createProject(db, 'A');
    const old = await openProject(db, id);
    const claimed = await openProject(db, id, {
      write: true,
      claim: () => true,
    });

    await expect(
      saveVersion(db, old.version, rename(old.data, 'old')),
    ).rejects.toThrow(StaleSaveError);
    await expect(
      restoreVersion(db, id, old.version.id, old.version),
    ).rejects.toThrow(StaleSaveError);
    await saveVersion(db, claimed.version, rename(claimed.data, 'new'));
    const { data } = await openProject(db, id);
    expect(data.content.objects['@default']!.name).toBe('new');
  });

  it('stores nothing when the claim no longer stands', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    await expect(
      openProject(db, id, { write: true, claim: () => false }),
    ).rejects.toThrow(LibraryError);
    await expect(saveVersion(db, version, data)).resolves.toBeDefined();
  });

  it('loads a save that comes just before the claim', async () => {
    const id = await createProject(db, 'A');
    const old = await openProject(db, id);
    const [, claimed] = await Promise.all([
      saveVersion(db, old.version, rename(old.data, 'last')),
      openProject(db, id, { write: true, claim: () => true }),
    ]);
    expect(claimed.data.content.objects['@default']!.name).toBe('last');
    await saveVersion(db, claimed.version, claimed.data);
  });

  it('refuses a save from a tab left on an older version', async () => {
    const id = await createProject(db, 'A');
    const first = await openProject(db, id);
    const second = await openProject(db, id);
    const newer = await saveVersion(db, first.version, first.data, {
      forceNew: true,
    });

    for (const forceNew of [false, true]) {
      await expect(
        saveVersion(db, second.version, second.data, { forceNew }),
      ).rejects.toThrow(StaleSaveError);
    }
    expect((await db.editor_projects.get(id))!.currentVersionId).toBe(newer.id);
  });

  it('accepts saves one after another', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    const once = await saveVersion(db, version, data);
    await expect(saveVersion(db, once, data)).resolves.toBeDefined();
  });

  it('saves data that holds reactive proxies', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    const proxied = {
      ...data,
      content: reactive(structuredClone(data.content)),
    };
    await expect(saveVersion(db, version, proxied)).resolves.toBeDefined();
  });

  it('saves a large project without stalling', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    const images = Object.fromEntries(
      Array.from({ length: 60000 }, (_, i) => [
        `i${i}`,
        { id: `i${i}`, isRemote: true, data: 'https://x', metadata: {} },
      ]),
    );
    const started = performance.now();
    await saveVersion(db, version, { ...data, media: { images } });
    expect(performance.now() - started).toBeLessThan(2000);
  }, 60000);

  it('clones the saved state and tags, not the history', async () => {
    const id = await createProject(db, 'A');
    await db.editor_projects.update(id, { tags: ['worm'] });
    const { version, data } = await openProject(db, id);
    await saveVersion(db, version, rename(data, 'edited'), { forceNew: true });

    const copy = await openProject(db, await cloneProject(db, id));
    expect(copy.project.name).toBe('A (copy)');
    expect(copy.project.tags).toEqual(['worm']);
    expect(copy.data.content.objects['@default']!.name).toBe('edited');
    expect(
      await db.editor_projects_versions
        .where('projectId')
        .equals(copy.project.id)
        .count(),
    ).toBe(1);
  });

  it('keeps details through import, clone and export', async () => {
    const source = await createProject(db, 'A');
    const file = JSON.parse((await exportProject(db, source)).content);
    file.$project = {
      name: 'B',
      author: ' Ann ',
      version: '2',
      description: 'one\ntwo',
      tags: [' worm ', 'worm', ''],
    };
    const expected = {
      author: 'Ann',
      version: '2',
      description: 'one\ntwo',
      tags: ['worm'],
    };

    const { projectId } = await importProjectFile(db, JSON.stringify(file));
    const cloneId = await cloneProject(db, projectId);
    expect((await openProject(db, cloneId)).project).toMatchObject(expected);
    const exported = JSON.parse((await exportProject(db, cloneId)).content);
    expect(exported.$project).toEqual({
      name: 'B (copy)',
      ...expected,
      id: (await db.editor_projects.get(cloneId))!.uuid,
      revision: 1,
      savedAt: expect.any(String),
    });
  });

  it('saves cleaned details, clears emptied ones, and marks the change', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    const id = await createProject(db, 'A');
    await updateDetails(db, id, { name: 'A', author: 'Ann', tags: ['x'] });

    vi.setSystemTime(new Date('2026-01-02T10:00:00Z'));
    const { project: saved } = await updateDetails(db, id, {
      name: ' B ',
      author: ' ',
      version: ' 1.0 ',
      tags: [],
    });

    expect(saved).toEqual(await db.editor_projects.get(id));
    expect(saved).toMatchObject({ name: 'B', version: '1.0', tags: [] });
    expect(saved).not.toHaveProperty('author');
    expect(saved.updatedAt).toEqual(new Date('2026-01-02T10:00:00Z'));
    expect(saved.currentVersion).toBe(3);
  });

  it('keeps details when the content is saved afterwards', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    const details = { name: 'B', author: 'Ann', tags: [] };
    const updated = await updateDetails(db, id, details, version);
    await saveVersion(db, updated.version!, rename(data, 'edited'), {
      forceNew: true,
    });
    expect((await openProject(db, id)).project).toMatchObject({
      name: 'B',
      author: 'Ann',
    });
  });

  it('refuses a blank title and a deleted project', async () => {
    const id = await createProject(db, 'A');
    await expect(
      updateDetails(db, id, { name: '  ', tags: [] }),
    ).rejects.toThrow('A project needs a name.');
    expect((await db.editor_projects.get(id))!.name).toBe('A');

    await deleteProject(db, id);
    await expect(
      updateDetails(db, id, { name: 'B', tags: [] }),
    ).rejects.toThrow('This project no longer exists.');
  });

  it('hides a deleted project, keeps its data and will not open it', async () => {
    const id = await createProject(db, 'A');
    await deleteProject(db, id);
    expect(await listProjects(db)).toEqual([]);
    expect((await db.editor_projects.get(id))!.deletedAt).toBeInstanceOf(Date);
    expect(await db.editor_projects_versions.count()).toBe(1);
    await expect(openProject(db, id)).rejects.toThrow(LibraryError);
    await expect(openProject(db, 999)).rejects.toThrow(LibraryError);
  });

  const deleted = async (name = 'A') => {
    const id = await createProject(db, name);
    await deleteProject(db, id);
    return id;
  };

  it('lists deleted projects only when asked', async () => {
    await deleted('Gone');
    await createProject(db, 'Kept');
    expect((await listProjects(db)).map((p) => p.name)).toEqual(['Kept']);

    const all = await listProjects(db, { includeDeleted: true });
    expect(all.map((p) => p.name)).toEqual(['Gone', 'Kept']);
    expect(matchProjects(all, '').map((p) => p.name)).toEqual(['Kept']);
    expect(matchProjects(all, 'go', true).map((p) => p.name)).toEqual(['Gone']);
  });

  it('restores a project as it was, also without a deletion date', async () => {
    const id = await createProject(db, 'A');
    await updateDetails(db, id, { name: 'A', author: 'Ann', tags: ['x'] });
    const before = await db.editor_projects.get(id);
    await db.editor_projects.update(id, { deleted: true });

    await restoreProject(db, id);
    await restoreProject(db, id);

    expect(await db.editor_projects.get(id)).toEqual(before);
    await expect(openProject(db, id)).resolves.toBeDefined();
    await expect(restoreProject(db, 999)).rejects.toThrow(LibraryError);
  });

  it('exports a deleted project and leaves it deleted', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    await saveVersion(db, version, rename(data, 'last'), { forceNew: true });
    await deleteProject(db, id);

    const file = JSON.parse((await exportProject(db, id)).content);
    expect(file.content.objects['@default'].name).toBe('last');
    expect(file.$project).toMatchObject({ name: 'A', revision: 2 });
    expect((await db.editor_projects.get(id))!.deleted).toBe(true);
  });

  it('restores a project whose data cannot be exported', async () => {
    const id = await deleted();
    await db.editor_projects_versions.clear();
    await expect(exportProject(db, id)).rejects.toThrow(LibraryError);
    await restoreProject(db, id);
    expect(await listProjects(db)).toHaveLength(1);
  });

  it('matches names ignoring case', () => {
    const projects = [
      { name: 'Worm V17' },
      { name: 'Other' },
    ] as EditorProject[];
    expect(matchProjects(projects, 'worm').map((p) => p.name)).toEqual([
      'Worm V17',
    ]);
    expect(matchProjects(projects, '')).toHaveLength(2);
  });

  it('exports a file that imports again, upgraded from an old shape', async () => {
    const id = await createProject(db, 'A');
    const { version } = await openProject(db, id);
    const old: any = structuredClone(DefaultProject);
    delete old.formatVersion;
    await db.editor_projects_versions.update(version.id, { data: old });

    const file = await exportProject(db, id);
    expect(JSON.parse(file.content).formatVersion).toBe(2);
    await expect(importProjectFile(db, file.content)).resolves.toBeDefined();
  });

  it.each([
    ["Lt Ouroumov's Worm CYOA V17", 'Lt-Ouroumovs-Worm-CYOA-V17'],
    ['Приключение 2', 'Приключение-2'],
    ['../??', 'project'],
  ])('names the export of %s', (name, base) => {
    const savedAt = new Date(2026, 11, 31, 14, 32);
    expect(exportFileName(name, 13, savedAt)).toBe(
      `${base}_r13_2026-12-31_1432.json`,
    );
  });

  it('seals the exported entry, and says what is in the file', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 31, 14, 32));
    const id = await createProject(db, 'A');
    const { project, version } = await openProject(db, id);

    const file = await exportProject(db, id);

    expect(file.fileName).toBe('A_r1_2026-12-31_1432.json');
    expect(JSON.parse(file.content).$project).toEqual({
      name: 'A',
      id: project.uuid,
      revision: 1,
      savedAt: new Date(2026, 11, 31, 14, 32).toISOString(),
    });
    const entry = await db.editor_projects_versions.get(version.id);
    expect(entry!.sealed).toBe(true);
    // Sealing is not a write that a tab has to reload for.
    const saved = await saveVersion(db, version, DefaultProject);
    expect(saved.revision).toBe(2);
  });

  const compressCurrent = async (id: number) => {
    const { version, data } = await openProject(db, id);
    await db.editor_projects_versions.update(version.id, {
      data: await compressData(rename(data, 'packed')),
    });
    return version;
  };

  it('opens, clones and exports a compressed current version', async () => {
    const id = await createProject(db, 'A');
    await compressCurrent(id);
    const name = (data: Project) => data.content.objects['@default']!.name;

    expect(name((await openProject(db, id)).data)).toBe('packed');
    const copy = await openProject(db, await cloneProject(db, id));
    expect(name(copy.data)).toBe('packed');
    const file = JSON.parse((await exportProject(db, id)).content);
    expect(file.content.objects['@default'].name).toBe('packed');
  });

  it('says when a compressed version is damaged', async () => {
    const id = await createProject(db, 'A');
    const version = await compressCurrent(id);
    await db.editor_projects_versions.update(version.id, {
      data: new Blob(['not gzip']),
    });
    for (const read of [openProject, cloneProject, exportProject]) {
      await expect(read(db, id)).rejects.toThrow(
        'The saved data of this project cannot be read.',
      );
    }
  });
});

describe('version history', () => {
  const at = (day: number, hour: number) =>
    vi.setSystemTime(new Date(2026, 0, day, hour));

  /** Version 'old' on day 1, then the default content, current, on day 2. */
  const twoVersions = async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    at(1, 9);
    const id = await createProject(db, 'A');
    let { version } = await openProject(db, id);
    version = await saveVersion(db, version, rename(DefaultProject, 'old'));
    const oldId = version.id;
    at(2, 9);
    version = await saveVersion(db, version, DefaultProject);
    at(3, 9);
    return { id, oldId, currentId: version.id };
  };
  const row = (id: number) => db.editor_projects_versions.get(id);

  it('lists versions newest first, without their data', async () => {
    const { id, oldId, currentId } = await twoVersions();
    const counts = { pages: 1, choices: 0 };
    expect(await listVersions(db, id)).toEqual([
      {
        id: currentId,
        savedAt: new Date(2026, 0, 2, 9),
        revision: 2,
        counts,
        isCurrent: true,
      },
      {
        id: oldId,
        savedAt: new Date(2026, 0, 1, 9),
        revision: 1,
        counts,
        isCurrent: false,
      },
    ]);
  });

  it('restores as a new current version', async () => {
    const { id, oldId, currentId } = await twoVersions();
    await updateDetails(db, id, { name: 'Renamed', tags: ['t'] });
    const before = [await row(oldId), await row(currentId)];
    const { currentVersion } = (await db.editor_projects.get(id))!;

    const restored = await restoreVersion(db, id, oldId);

    expect([await row(oldId), await row(currentId)]).toEqual(before);
    expect([oldId, currentId]).not.toContain(restored.version.id);
    expect(restored.data).toEqual(rename(DefaultProject, 'old'));
    expect(restored.project).toMatchObject({
      name: 'A',
      tags: [],
      currentVersionId: restored.version.id,
      currentVersion: currentVersion + 1,
      updatedAt: new Date(2026, 0, 3, 9),
    });
    expect((await openProject(db, id)).data).toEqual(restored.data);
  });

  it('restores compressed data in an older shape', async () => {
    const { id, oldId } = await twoVersions();
    const old: any = structuredClone(DefaultProject);
    delete old.formatVersion;
    await db.editor_projects_versions.update(oldId, {
      data: await compressData(old),
    });
    const { data } = await restoreVersion(db, id, oldId);
    expect(data.formatVersion).toBe(2);
  });

  it('changes nothing when a version cannot be restored', async () => {
    const { id, oldId, currentId } = await twoVersions();
    const other = await createProject(db, 'B');
    const foreign = (await openProject(db, other)).version.id;
    await db.editor_projects_versions.update(oldId, {
      data: new Blob(['broken']),
    });
    const before = await db.editor_projects.get(id);
    const count = await db.editor_projects_versions.count();

    // Damaged, another project's, and pruned away.
    for (const versionId of [oldId, foreign, 999]) {
      await expect(restoreVersion(db, id, versionId)).rejects.toThrow(
        LibraryError,
      );
    }
    await deleteProject(db, id);
    await expect(restoreVersion(db, id, currentId)).rejects.toThrow(
      LibraryError,
    );
    await expect(listVersions(db, id)).rejects.toThrow(LibraryError);

    expect(await db.editor_projects.get(id)).toMatchObject({
      currentVersionId: before!.currentVersionId,
      currentVersion: before!.currentVersion,
    });
    expect(await db.editor_projects_versions.count()).toBe(count);
  });

  it('refuses to restore over a change made elsewhere', async () => {
    const { id, oldId } = await twoVersions();
    const mine = await openProject(db, id);
    const other = await openProject(db, id);
    await saveVersion(db, other.version, rename(other.data, 'theirs'));
    const count = await db.editor_projects_versions.count();

    await expect(restoreVersion(db, id, oldId, mine.version)).rejects.toThrow(
      StaleSaveError,
    );
    expect(await db.editor_projects_versions.count()).toBe(count);
    const now = await openProject(db, id);
    expect(now.data.content.objects['@default']!.name).toBe('theirs');
    await restoreVersion(db, id, oldId, now.version);
  });

  it('groups versions by local day', () => {
    const entry = (id: number, day: number, hour: number) => ({
      id,
      savedAt: new Date(2026, 0, day, hour),
      isCurrent: false,
    });
    const groups = groupByDay(
      [entry(4, 10, 0), entry(3, 9, 23), entry(2, 9, 1), entry(1, 7, 12)],
      new Date(2026, 0, 10, 12),
    );
    expect(groups.map((g) => [g.label, g.versions.map((v) => v.id)])).toEqual([
      ['Today', [4]],
      ['Yesterday', [3, 2]],
      ['2026-01-07', [1]],
    ]);
  });
});

describe('revisions and versioned details', () => {
  const entries = async (id: number) =>
    db.editor_projects_versions.where('projectId').equals(id).sortBy('id');
  const stored = async (id: number) => (await db.editor_projects.get(id))!;

  it('numbers each new entry and snapshots the details', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    const saved = await saveVersion(db, version, data, { forceNew: true });
    await updateDetails(db, id, { name: 'B', tags: [] }, saved);

    expect(
      (await entries(id)).map((e) => [e.revision, e.details!.name]),
    ).toEqual([
      [1, 'A'],
      [2, 'A'],
      [3, 'B'],
    ]);
    expect((await stored(id)).currentVersion).toBe(3);
  });

  it('keeps the revision when auto-save updates in place', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    vi.setSystemTime(new Date('2026-01-01T10:01:00Z'));
    const saved = await saveVersion(db, version, rename(data, 'edited'));

    expect(saved.id).toBe(version.id);
    expect(await entries(id)).toMatchObject([
      { revision: 1, savedAt: new Date('2026-01-01T10:01:00Z') },
    ]);
  });

  it('starts a new revision after the entry is sealed', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    // Sealed by another tab, after this one read the entry.
    await db.editor_projects_versions.update(version.id, { sealed: true });
    const saved = await saveVersion(db, version, rename(data, 'edited'));

    expect(saved.id).not.toBe(version.id);
    expect(saved.revision).toBe(2);
    expect(saved).not.toHaveProperty('sealed');
  });

  it('restores the details with the data', async () => {
    const id = await createProject(db, 'A');
    const { version } = await openProject(db, id);
    await updateDetails(db, id, { name: 'B', author: 'Ann', tags: ['x'] });
    await updateDetails(db, id, { name: 'C', author: 'Ann', tags: [] });

    const { project, version: restored } = await restoreVersion(
      db,
      id,
      version.id,
    );

    expect(project).toMatchObject({ name: 'A', tags: [], currentVersion: 4 });
    expect(project).not.toHaveProperty('author');
    expect(restored).toMatchObject({
      revision: 4,
      details: { name: 'A', tags: [] },
    });
  });

  it('keeps current details when restoring an entry without any', async () => {
    const id = await createProject(db, 'A');
    const { version } = await openProject(db, id);
    await updateDetails(db, id, { name: 'B', author: 'Ann', tags: [] });
    await db.editor_projects_versions.update(version.id, {
      details: undefined,
      revision: undefined,
    });

    const { project } = await restoreVersion(db, id, version.id);

    expect(project).toMatchObject({
      name: 'B',
      author: 'Ann',
      currentVersion: 3,
    });
  });

  it('writes nothing when the details did not change', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
    const id = await createProject(db, 'A');
    const before = await stored(id);
    vi.setSystemTime(new Date('2026-01-02T10:00:00Z'));
    const result = await updateDetails(db, id, { name: ' A ', tags: [] });

    expect(result.version).toBeUndefined();
    expect(await stored(id)).toEqual(before);
    expect(await entries(id)).toHaveLength(1);
  });

  it('starts a clone at revision 1 with its own uuid', async () => {
    const id = await createProject(db, 'A');
    const { version, data } = await openProject(db, id);
    await saveVersion(db, version, data, { forceNew: true });

    const copyId = await cloneProject(db, id);

    const copy = await stored(copyId);
    expect(copy.currentVersion).toBe(1);
    expect(copy.uuid).not.toBe((await stored(id)).uuid);
    expect(await entries(copyId)).toMatchObject([
      { revision: 1, details: { name: 'A (copy)', tags: [] } },
    ]);
  });
});
