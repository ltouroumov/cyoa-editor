import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ObjStylesGen, ProjectStylesGen, RowStylesGen } from './engine';

import { V1ProjectSchema } from '~/lib/import/schema/v1-format';

const file = fileURLToPath(
  new URL('../../../../docs/samples/styling-test.json', import.meta.url),
);
const load = () => JSON.parse(readFileSync(file, 'utf8'));

/** Declarations that switch nothing on. */
const unset = (css: string): string[] =>
  css
    .split('\n')
    .filter((line) => /: (initial|none);$|undefined|NaN/.test(line));

describe('styling sample project', () => {
  it('is a valid V1 project', () => {
    expect(V1ProjectSchema.safeParse(load()).error).toBeUndefined();
  });

  it('turns on every setting at project level', () => {
    const { styling } = load();
    expect(unset(new ProjectStylesGen().gen(styling))).toEqual([]);
    // The object gradient would cover the object picture, so the project level
    // shows the picture and the private row shows the gradients
    expect(unset(new ObjStylesGen().gen(styling))).toEqual([
      '--obj-selected-bg-image: none;',
    ]);
    expect(
      unset(new RowStylesGen({ container: '#row-x' }).gen(styling)),
    ).toEqual([]);
  });

  it('has a private row and a private choice with their own styles', () => {
    const project = load();
    const row = project.rows.find((r: any) => r.isPrivateStyling);
    const choice = project.rows
      .flatMap((r: any) => r.objects)
      .find((o: any) => o.isPrivateStyling);
    expect(
      unset(new RowStylesGen({ container: '#row-x' }).gen(row.styling)),
    ).toEqual([]);
    expect(unset(new ObjStylesGen().gen(choice.styling))).toEqual([
      '--obj-selected-bg-image: none;',
    ]);
  });
});
