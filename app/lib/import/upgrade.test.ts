import { clone } from 'ramda';
import { describe, expect, it } from 'vitest';

import { V2ProjectSchema } from './schema/v2-format';
import { upgradeProject } from './upgrade';
import { validateProject } from './validate';

const choice = () => ({
  id: 'a',
  type: 'choice',
  name: 'A',
  header: { title: 'A', layout: '2' },
  components: {
    price: {
      type: 'price',
      scores: [
        {
          id: 's1',
          scoreId: 'p',
          type: 'cost',
          value: 2,
          activeWhen: { isSelected: 'a' },
        },
      ],
    },
    requirements: {
      type: 'requirements',
      mode: 'all',
      requirements: [
        { id: 'q1', type: 'required', mode: 'all', objectIds: ['a'] },
      ],
    },
  },
});

// A project as saved before `formatVersion` existed.
const old = () => ({
  content: {
    objects: {
      '@default': { id: '@default', type: 'page', name: 'Default' },
      r: {
        id: 'r',
        type: 'row',
        name: 'R',
        layout: { itemAlign: 'left', itemWidth: 20 },
        requirements: { allowedChoices: 0 },
      },
      a: choice(),
    },
    children: {
      '@root': [{ id: '@default' }],
      '@default': [{ id: 'r' }],
      r: [{ id: 'a' }],
    },
    scores: { p: { id: 'p', title: 'P', unit: 'pt', defaultValue: 10 } },
  },
  config: { pages: { main: '@default' }, backpack: { rows: [] } },
  styles: {
    rules: {
      st: {
        id: 'st',
        type: 'simple',
        target: 'choice',
        content: { gap: '1rem' },
        header: { background: { image: 'x.png' } },
      },
    },
    defaults: {},
  },
  media: { images: {} },
  clipboard: [{ type: 'object', id: 'k', data: choice() }],
});

describe('upgradeProject', () => {
  it('brings an old project to the current shape', () => {
    const input = old();
    const upgraded = upgradeProject(input);
    const objects = upgraded.content.objects as Record<string, any>;
    const converted = objects.a;

    expect(V2ProjectSchema.safeParse(upgraded).error).toBeUndefined();
    expect(validateProject(upgraded)).toEqual([]);
    expect(converted.components.price.scores[0].line).toMatchObject({
      default: null,
      cases: [{ when: { isSelected: 'a' } }],
    });
    expect(converted.components.requirements.requirements[0].terms).toEqual([
      { isSelected: 'a' },
    ]);
    expect(objects.r.requirements).not.toHaveProperty('allowedChoices');
    expect(objects.r.components).toEqual({});
    expect(converted.header.layout).toBe('left');
    expect(upgraded.styles.rules.st).toMatchObject({
      contents: { gap: '1rem' },
      header: { background: { imageUrl: 'x.png' } },
    });
    expect(upgraded.config.backpack).toEqual({ page: '@backpack' });
    expect(upgraded.content.children['@root']).toContainEqual({
      id: '@backpack',
    });
    expect((upgraded.clipboard[0]!.data as any).header.layout).toBe('left');
    expect(input).toEqual(old());
  });

  it('upgrades the clipboard along with the project', () => {
    const upgraded = upgradeProject(old());
    const inClipboard = upgraded.clipboard[0]!.data as any;
    const inContent = (upgraded.content.objects as any).a;

    // Case ids are generated, so compare everything else.
    const withoutIds = (value: unknown) =>
      JSON.stringify(value, (key, v) => (key === 'id' ? undefined : v));
    expect(withoutIds(inClipboard.components)).toBe(
      withoutIds(inContent.components),
    );
  });

  it('leaves current data alone', () => {
    const upgraded = upgradeProject(old());
    const copy = clone(upgraded);
    expect(upgradeProject(upgraded)).toEqual(copy);
  });

  it('refuses a project from a newer version', () => {
    const upgraded = upgradeProject(old());
    expect(() => upgradeProject({ ...upgraded, formatVersion: 3 })).toThrow(
      /newer version/,
    );
  });
});
