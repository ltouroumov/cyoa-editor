import 'fake-indexeddb/auto';

import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import {
  createProject,
  deleteProject,
  openProject,
  restoreProject,
  saveVersion,
} from '~/lib/editor/library';
import {
  countVersions,
  maintainVersions,
  sweepDeletedProjects,
} from '~/lib/editor/maintenance';
import {
  compressData,
  countContent,
  readVersionData,
} from '~/lib/editor/versionData';
import { AppDb } from '~/lib/shared/db';

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(async () => {
  vi.useRealTimers();
  await db.delete();
});

const at = (hour: number, minute = 0) =>
  vi.setSystemTime(new Date(2026, 0, 1, hour, minute));

/** Versions at 9:00, 9:10 and 11:00; the last is current. */
const project = async () => {
  at(9);
  const id = await createProject(db, 'A');
  let { version } = await openProject(db, id);
  for (const [hour, minute] of [
    [9, 10],
    [11, 0],
  ] as const) {
    at(hour, minute);
    version = await saveVersion(db, version, DefaultProject, {
      forceNew: true,
    });
  }
  return id;
};

const versions = (id: number) =>
  db.editor_projects_versions.where('projectId').equals(id).sortBy('id');

describe('version maintenance', () => {
  it('prunes, and compresses all but the current version', async () => {
    const id = await project();
    const other = await project();

    await maintainVersions(db, id);

    const [old, current, ...rest] = await versions(id);
    expect(rest).toEqual([]);
    expect(old!.data).toBeInstanceOf(Blob);
    expect(await readVersionData(old!.data)).toEqual(DefaultProject);
    expect(current!.data).toEqual(DefaultProject);
    expect(await versions(other)).toHaveLength(3);
  });

  it('leaves a finished project alone', async () => {
    const id = await project();
    await maintainVersions(db, id);
    const compress = vi.fn(compressData);
    await maintainVersions(db, id, compress);
    expect(compress).not.toHaveBeenCalled();
  });

  it('keeps what another tab wrote during compression', async () => {
    const id = await project();
    const newer = structuredClone(DefaultProject);
    newer.content.objects['@default']!.name = 'newer';

    await maintainVersions(db, id, async (data) => {
      const blob = await compressData(data);
      const [old] = await versions(id);
      await db.editor_projects_versions.update(old!.id, {
        data: newer,
        version: 2,
      });
      return blob;
    });

    const [old] = await versions(id);
    expect(old!.data).toEqual(newer);
  });

  it('handles versions saved before this change', async () => {
    const id = await project();
    const old: any = structuredClone(DefaultProject);
    delete old.formatVersion;
    await db.editor_projects_versions
      .where('projectId')
      .equals(id)
      .modify((v: any) => {
        delete v.updatedAt;
        delete v.version;
        v.data = old;
      });

    await maintainVersions(db, id);

    const kept = await versions(id);
    expect(kept).toHaveLength(2);
    expect(await readVersionData(kept[0]!.data)).toEqual(old);
  });

  it('keeps another tab’s write that reuses the change counter', async () => {
    at(9);
    const id = await createProject(db, 'A');
    const opened = (await openProject(db, id)).version;
    const named = (name: string) => {
      const data = structuredClone(DefaultProject);
      data.content.objects['@default']!.name = name;
      return data;
    };
    at(9, 1);
    const mine = await saveVersion(db, opened, named('mine'));
    at(9, 2);
    await saveVersion(db, mine, named('next'), { forceNew: true });

    await maintainVersions(db, id, async (data) => {
      const blob = await compressData(data);
      // Written directly: `saveVersion` refuses this, but an older app in
      // another tab does not.
      await db.editor_projects_versions.update(opened.id, {
        data: named('theirs'),
        version: mine.version,
        updatedAt: new Date(2026, 0, 1, 9, 3),
      });
      return blob;
    });

    const [first] = await versions(id);
    const kept: any = await readVersionData(first!.data);
    expect(kept.content.objects['@default'].name).toBe('theirs');
  });

  it('does not hold the write lock while reading versions', async () => {
    const id = await project();
    await maintainVersions(db, id);
    const modes: (string | undefined)[] = [];
    db.editor_projects_versions.hook('reading', (version) => {
      modes.push(Dexie.currentTransaction?.mode);
      return version;
    });

    await maintainVersions(db, id);

    expect(modes.length).toBeGreaterThan(0);
    expect(modes).not.toContain('readwrite');
  });

  it('does nothing for a project that is gone', async () => {
    await expect(maintainVersions(db, 999)).resolves.toBeUndefined();
  });

  const uncount = (id: number) =>
    db.editor_projects_versions
      .where('projectId')
      .equals(id)
      .modify((v) => {
        delete v.counts;
      });
  const counts = { pages: 1, choices: 0 };

  it('counts old versions and changes nothing else', async () => {
    const id = await project();
    const [first] = await versions(id);
    await db.editor_projects_versions.update(first!.id, {
      data: await compressData(DefaultProject),
    });
    await uncount(id);
    const before = await versions(id);

    await countVersions(db, id);

    const after = await versions(id);
    expect(after).toHaveLength(3);
    expect(after.map((v) => v.counts)).toEqual([counts, counts, counts]);
    expect(after.map(({ counts: _, data: _d, ...rest }) => rest)).toEqual(
      before.map(({ data: _d, ...rest }) => rest),
    );
  });

  it('counts past a damaged version', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const id = await project();
    await uncount(id);
    const [, second] = await versions(id);
    await db.editor_projects_versions.update(second!.id, {
      data: new Blob(['broken']),
    });
    await countVersions(db, id);
    expect((await versions(id)).map((v) => v.counts)).toEqual([
      counts,
      undefined,
      counts,
    ]);
  });

  it('discards counts of a version written meanwhile', async () => {
    const id = await project();
    await uncount(id);
    const newest = (await versions(id)).at(-1)!;
    let written = false;
    await countVersions(db, id, (data) => {
      // Runs before the counting transaction opens, so this write lands first.
      if (!written) {
        written = true;
        void db.editor_projects_versions.update(newest.id, {
          updatedAt: new Date(2030, 0, 1),
        });
      }
      return countContent(data);
    });
    expect((await versions(id)).at(-1)!.counts).toBeUndefined();
  });

  it('counts during the usual run', async () => {
    const id = await project();
    await uncount(id);
    await maintainVersions(db, id);
    expect((await versions(id)).map((v) => v.counts)).toEqual([counts, counts]);
  });
});

describe('sweeping deleted projects', () => {
  const NOW = new Date(2026, 2, 1);
  const daysAgo = (days: number) =>
    new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

  const deletedFor = async (days: number, extra = 0) => {
    const id = await project();
    let { version } = await openProject(db, id);
    for (let i = 0; i < extra; i++) {
      at(12, i);
      version = await saveVersion(db, version, DefaultProject, {
        forceNew: true,
      });
    }
    await deleteProject(db, id);
    await db.editor_projects.update(id, { deletedAt: daysAgo(days) });
    return id;
  };
  const stored = (id: number) => db.editor_projects.get(id);

  it.each([
    [9, 12],
    [10, 10],
    [21, 1],
  ])('after %i days keeps %i versions', async (days, count) => {
    const id = await deletedFor(days, 9);
    const newest = (await versions(id)).slice(-count);

    await sweepDeletedProjects(db, NOW);

    expect(await versions(id)).toEqual(newest);
    expect((await stored(id))!.currentVersionId).toBe(newest.at(-1)!.id);
  });

  it('removes a project and its versions after 30 days', async () => {
    const gone = await deletedFor(30);
    const empty = await deletedFor(31);
    await db.editor_projects_versions.where('projectId').equals(empty).delete();
    const kept = await project();

    await sweepDeletedProjects(db, NOW);

    expect(await stored(gone)).toBeUndefined();
    expect(await stored(empty)).toBeUndefined();
    expect(await versions(gone)).toEqual([]);
    expect(await versions(kept)).toHaveLength(3);
    expect(await stored(kept)).toBeDefined();
  });

  it('starts the count for a deletion without a date', async () => {
    const id = await deletedFor(40);
    await db.editor_projects.update(id, { deletedAt: undefined });

    await sweepDeletedProjects(db, NOW);

    expect((await stored(id))!.deletedAt).toEqual(NOW);
    expect(await versions(id)).toHaveLength(3);
  });

  it('leaves a project restored during the sweep alone', async () => {
    const id = await deletedFor(21);
    const table = db.editor_projects_versions;
    const get = table.get.bind(table);
    vi.spyOn(table, 'get').mockImplementationOnce((async (key: number) => {
      await restoreProject(db, id);
      return get(key);
    }) as any);

    await sweepDeletedProjects(db, NOW);

    expect((await stored(id))!.deleted).toBeUndefined();
    expect(await versions(id)).toHaveLength(3);
  });

  it('goes on after a project that fails', async () => {
    const first = await deletedFor(21);
    const second = await deletedFor(21);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.editor_projects_versions, 'get').mockImplementationOnce(() => {
      throw new Error('broken');
    });

    await sweepDeletedProjects(db, NOW);

    expect(await versions(first)).toHaveLength(3);
    expect(await versions(second)).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('reads no version data when there is nothing to prune', async () => {
    await deletedFor(5);
    const id = await deletedFor(21);
    await sweepDeletedProjects(db, NOW);
    const read = vi.fn((version) => version);
    db.editor_projects_versions.hook('reading', read);

    await sweepDeletedProjects(db, NOW);

    expect(read).not.toHaveBeenCalled();
    expect(await versions(id)).toHaveLength(1);
  });
});
