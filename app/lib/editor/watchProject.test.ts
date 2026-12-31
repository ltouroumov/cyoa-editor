import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createProject,
  deleteProject,
  openProject,
  saveVersion,
  updateDetails,
} from '~/lib/editor/library';
import { watchProject } from '~/lib/editor/watchProject';
import { AppDb } from '~/lib/shared/db';

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
});
afterEach(async () => {
  await db.delete();
});

describe('watchProject', () => {
  it('reports saves, renames and deletion', async () => {
    const id = await createProject(db, 'A');
    const seen: (string | null)[] = [];
    const stop = watchProject(db, id, (p) => seen.push(p && p.name));
    await vi.waitFor(() => expect(seen).toEqual(['A']));
    const { version, data } = await openProject(db, id);
    await saveVersion(db, version, data);
    await vi.waitFor(() => expect(seen).toEqual(['A', 'A']));
    await updateDetails(db, id, { name: 'B', tags: [] });
    await vi.waitFor(() => expect(seen.at(-1)).toBe('B'));
    await deleteProject(db, id);
    await vi.waitFor(() => expect(seen.at(-1)).toBeNull());
    stop();
  });
});
