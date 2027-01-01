import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { importProject, toProjectFile } from '~/lib/import/project';
import { V2ProjectSchema, V2SchemaId } from '~/lib/import/schema/v2-format';
import { validateProject } from '~/lib/import/validate';
import type { AddonObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const sample = (name: string) =>
  JSON.parse(readFileSync(`docs/samples/${name}.json`, 'utf8'));

describe('importProject', () => {
  it.each([
    ['buttons-test', ['id-renamed', 'reset-dropped']],
    ['layout-test', []],
    ['pictures-test', []],
    ['rare-features-test', []],
    ['styling-test', []],
    ['words-test', ['word-order']],
  ])('imports %s', async (name, codes) => {
    const { data, warnings } = await importProject(sample(name));

    expect(V2ProjectSchema.safeParse(data).error).toBeUndefined();
    expect(
      validateProject(data).filter((issue) => issue.severity === 'error'),
    ).toEqual([]);
    expect(warnings.map((warning) => warning.code).sort()).toEqual(codes);
  });

  it('puts the button first in its row', async () => {
    const { data } = await importProject(sample('buttons-test'));
    const [first] = data.content.children.uni!;

    expect(data.content.objects[first!.id]).toMatchObject({
      type: 'button',
      components: { draw: { count: 1 } },
    });
  });

  it("keeps an addon's selection mode through a download", async () => {
    const { data, details } = await importProject({
      rows: [
        {
          id: 'r',
          objects: [{ id: 'a', addons: [{ id: 'x', title: 'Extra' }] }],
        },
      ],
    });
    const addon = data.content.objects.x as AddonObject;
    addon.components['selection-mode'] = {
      type: ComponentType.SelectionMode,
      mode: 'manual',
    };

    const read = await importProject(
      JSON.parse(toProjectFile(data, details)),
    );

    expect(
      (read.data.content.objects.x as AddonObject).components['selection-mode'],
    ).toEqual({ type: 'selection-mode', mode: 'manual' });
  });

  it('reads back a V2 file unchanged', async () => {
    const { data } = await importProject(sample('words-test'));
    const file = JSON.parse(
      JSON.stringify({ $schema: V2SchemaId, $project: { name: 'x' }, ...data }),
    );

    const again = await importProject(file);

    expect(again.data).toEqual(JSON.parse(JSON.stringify(data)));
    expect(again.warnings).toEqual([]);
  });

  it('reads back its own downloads', async () => {
    const { data } = await importProject(sample('words-test'));
    const file = JSON.parse(toProjectFile(data, { name: 'My CYOA', tags: [] }));

    const again = await importProject(file);

    expect(again.details.name).toBe('My CYOA');
    expect(again.data).toEqual(JSON.parse(JSON.stringify(data)));
  });

  const details = {
    name: 'My CYOA',
    author: 'Ann',
    version: '1.2 beta',
    description: 'Line one\n\nLine two',
    tags: ['worm', 'fantasy'],
  };

  it('carries the project details', async () => {
    const { data } = await importProject(sample('words-test'));
    const file = toProjectFile(data, details);
    expect((await importProject(JSON.parse(file))).details).toEqual(details);
  });

  it('leaves empty details out of the file', async () => {
    const { data } = await importProject(sample('words-test'));
    const file = toProjectFile(data, { name: 'x', author: '  ', tags: [] });
    expect(JSON.parse(file).$project).toEqual({ name: 'x' });
  });

  it.each([
    { author: 1 },
    { version: 2 },
    { description: [] },
    { tags: null },
    { tags: 'worm' },
    { tags: [1] },
  ])('refuses a header with %o', async (bad) => {
    const { data } = await importProject(sample('words-test'));
    const file = JSON.parse(toProjectFile(data, details));
    Object.assign(file.$project, bad);
    await expect(importProject(file)).rejects.toThrow('Invalid Schema');
  });

  it('reads a download made before files carried a header', async () => {
    const { data } = await importProject(sample('words-test'));
    const bare = JSON.parse(JSON.stringify(data));

    const again = await importProject(bare);

    expect(again.details.name).toBe('Imported Project');
    expect(again.data).toEqual(bare);
  });

  it('imports a project without rows', async () => {
    const { details } = await importProject({ rows: [] });

    expect(details.name).toBe('Imported Project');
  });

  it('carries uuid, revision and time', async () => {
    const { data } = await importProject(sample('words-test'));
    const stamp = {
      uuid: crypto.randomUUID(),
      revision: 13,
      savedAt: new Date('2026-12-31T14:32:05.123Z'),
    };

    const file = JSON.parse(toProjectFile(data, details, stamp));

    expect(file.$project.id).toBe(stamp.uuid);
    expect((await importProject(file)).stamp).toEqual(stamp);
  });

  it.each([
    { id: 'x' },
    { revision: 0 },
    { revision: 1.5 },
    { savedAt: 'yesterday' },
  ])('refuses a header with %o', async (bad) => {
    const { data } = await importProject(sample('words-test'));
    const file = JSON.parse(toProjectFile(data, details));
    Object.assign(file.$project, bad);
    await expect(importProject(file)).rejects.toThrow('Invalid Schema');
  });

  it('says whether a file had a header', async () => {
    const v1 = await importProject(sample('words-test'));
    const bare = await importProject(JSON.parse(JSON.stringify(v1.data)));
    const own = await importProject(
      JSON.parse(toProjectFile(v1.data, details)),
    );

    expect([v1.hasHeader, bare.hasHeader, own.hasHeader]).toEqual([
      false,
      false,
      true,
    ]);
    expect([v1.stamp, bare.stamp]).toEqual([{}, {}]);
  });

  it('refuses anything else', async () => {
    await expect(importProject({ hello: 1 })).rejects.toThrow('Invalid Schema');
  });
});
