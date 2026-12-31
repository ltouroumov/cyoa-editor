import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { createProject } from '~/lib/editor/library';
import { AppDb } from '~/lib/shared/db';
import { createUuid } from '~/lib/shared/uuid';

const V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
});

/** As on a page served over plain HTTP, which has no `randomUUID`. */
const insecure = () => {
  const getRandomValues = crypto.getRandomValues.bind(crypto);
  vi.stubGlobal('crypto', { getRandomValues });
};

describe('createUuid', () => {
  it('makes distinct v4 uuids without randomUUID', () => {
    insecure();
    const made = [createUuid(), createUuid()];

    expect(made[0]).toMatch(V4);
    expect(made[1]).toMatch(V4);
    expect(made[0]).not.toBe(made[1]);
  });

  it('lets a project be created without randomUUID', async () => {
    insecure();
    const db = new AppDb();
    const id = await createProject(db, 'A');

    expect((await db.editor_projects.get(id))!.uuid).toMatch(V4);
    await db.delete();
  });
});
