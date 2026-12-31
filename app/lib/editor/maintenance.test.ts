import 'fake-indexeddb/auto';

import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { createProject, openProject, saveVersion } from '~/lib/editor/library';
import { maintainVersions } from '~/lib/editor/maintenance';
import { compressData, readVersionData } from '~/lib/editor/versionData';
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

  it('keeps a second tab’s save that reuses the change counter', async () => {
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
    const next = await saveVersion(db, mine, named('next'), { forceNew: true });

    await maintainVersions(db, id, async (data) => {
      const blob = await compressData(data);
      // The other tab still has the first version open, and saves over it.
      at(9, 3);
      await saveVersion(db, opened, named('theirs'));
      at(9, 4);
      await saveVersion(db, next, named('next'));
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
});
