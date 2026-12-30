import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { importProject, toProjectFile } from '~/lib/import/project';
import { V2ProjectSchema, V2SchemaId } from '~/lib/import/schema/v2-format';
import { validateProject } from '~/lib/import/validate';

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

    expect(again.project.name).toBe('My CYOA');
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
    expect((await importProject(JSON.parse(file))).project).toMatchObject(
      details,
    );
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

    expect(again.project.name).toBe('Imported Project');
    expect(again.data).toEqual(bare);
  });

  it('imports a project without rows', async () => {
    const { project } = await importProject({ rows: [] });

    expect(project.name).toBe('Imported Project');
  });

  it('refuses anything else', async () => {
    await expect(importProject({ hello: 1 })).rejects.toThrow('Invalid Schema');
  });
});
