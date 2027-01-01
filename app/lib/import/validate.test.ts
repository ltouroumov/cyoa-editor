import { clone } from 'ramda';
import { describe, expect, it } from 'vitest';

import { validateProject } from './validate';

import { DefaultProject } from '~/lib/editor/defaults';
import { V2ProjectSchema } from '~/lib/import/schema/v2-format';

type Draft = any;

const choice = (components: Draft = {}) => ({
  id: 'c',
  type: 'choice',
  name: 'C',
  header: { title: 'C' },
  components,
});

const issues = (mutate: (project: Draft) => void) => {
  const project: Draft = clone(DefaultProject);
  mutate(project);
  return validateProject(project);
};

const withChoice = (components: Draft) =>
  issues((p) => {
    p.content.objects.c = choice(components);
  });

const page = (id: string, pageType: string) => ({
  id,
  type: 'page',
  name: id,
  pageType,
  requirements: {},
});

describe('validateProject', () => {
  it('accepts a new project', () => {
    expect(validateProject(DefaultProject)).toEqual([]);
  });

  const errors: [string, string, (p: Draft) => void][] = [
    [
      'a key that differs from its id',
      '@default',
      (p) => {
        p.content.objects['@default'].id = 'x';
      },
    ],
    [
      'an id in two dictionaries',
      '@default',
      (p) => {
        p.content.groups['@default'] = { id: '@default', name: 'G' };
      },
    ],
    [
      'a missing child',
      '@default',
      (p) => {
        p.content.children['@default'] = [{ id: 'gone' }];
      },
    ],
    [
      'a missing config page',
      'gone',
      (p) => {
        p.config.pages.start = 'gone';
      },
    ],
    [
      'a special page in the navigation',
      's',
      (p) => {
        p.content.objects.s = page('s', 'special');
        p.config.pages.navigation.push({ id: 'e', page: 's' });
      },
    ],
    [
      'a page twice in the navigation',
      '@default',
      (p) => {
        p.config.pages.navigation.push({ id: 'e', page: '@default' });
      },
    ],
    [
      'a main page as a backpack tab',
      '@default',
      (p) => {
        p.config.backpack.tabs.push({ page: '@default' });
      },
    ],
    [
      'a page in two tabs',
      '@backpack',
      (p) => {
        p.config.backpack.tabs.push({ page: '@backpack' });
      },
    ],
    [
      'a backpack without tabs',
      'backpack',
      (p) => {
        p.config.backpack.tabs = [];
      },
    ],
    [
      'a start page that is not a main page',
      's',
      (p) => {
        p.content.objects.s = page('s', 'special');
        p.config.pages.start = 's';
      },
    ],
    [
      'an unknown style',
      '@default',
      (p) => {
        p.content.objects['@default'].styles = ['gone'];
      },
    ],
    [
      'an unknown image',
      'c',
      (p) => {
        p.content.objects.c = choice();
        p.content.objects.c.header.image = 'gone';
      },
    ],
  ];

  it.each(errors)('reports %s', (_, id, mutate) => {
    expect(issues(mutate)).toMatchObject([{ severity: 'error', id }]);
  });

  const components: [string, Draft][] = [
    ['group', { groups: { type: 'groups', groupIds: ['gone'] } }],
    ['variable', { toggle: { type: 'toggle', variableId: 'gone' } }],
    [
      'score',
      {
        price: {
          type: 'price',
          scores: [
            { id: 's', line: { scoreId: 'gone', type: 'cost', value: 1 } },
          ],
        },
      },
    ],
    [
      'row',
      {
        'adjust-limit': {
          type: 'adjust-limit',
          limits: [{ rowId: '@default', add: 1 }],
        },
      },
    ],
    ['target', { grants: { type: 'grants', targets: ['gone'] } }],
  ];

  it.each(components)('reports an unknown %s in a component', (_, value) => {
    expect(withChoice(value)).toMatchObject([{ severity: 'error', id: 'c' }]);
  });

  it('accepts a heading that has nothing under it yet', () => {
    const found = issues((p) => {
      p.config.pages.navigation.push({ id: 'h', label: 'Empty' });
    });
    expect(found).toEqual([]);
  });

  it('accepts groups and rows as exclusion targets', () => {
    expect(
      withChoice({
        excludes: { type: 'excludes', targets: ['c', '@backpack.view'] },
      }),
    ).toEqual([]);
  });

  it.each([
    ['no', {}],
    ['two', { reset: { type: 'reset' }, draw: { type: 'draw', count: 1 } }],
  ])('reports a button with %s actions', (_, value) => {
    const found = issues((p) => {
      p.content.objects.b = { ...choice(value), id: 'b', type: 'button' };
    });
    expect(found).toMatchObject([{ severity: 'error', id: 'b' }]);
  });

  it('reports a score comparison in a starting value', () => {
    const found = issues((p) => {
      p.content.scores.p = {
        id: 'p',
        title: 'P',
        unit: '',
        defaultValue: {
          default: 0,
          cases: [
            {
              id: 'k',
              when: { not: { compare: [{ score: 'p' }, '>', 1] } },
              value: 1,
            },
          ],
        },
      };
    });
    expect(found).toMatchObject([{ severity: 'error', id: 'p' }]);
  });

  it.each(['display', 'choices'])(
    'warns about an unknown id in the %s condition of a page',
    (key) => {
      const found = issues((project) => {
        project.content.objects['@default'].requirements = {
          [key]: { isSelected: 'nope' },
        };
      });

      expect(found).toMatchObject([{ severity: 'warning', id: '@default' }]);
    },
  );

  it('rejects a page without requirements', () => {
    const project: Draft = clone(DefaultProject);
    expect(V2ProjectSchema.safeParse(project).success).toBe(true);
    delete project.content.objects['@default'].requirements;

    expect(V2ProjectSchema.safeParse(project).success).toBe(false);
  });

  it('only warns about an unknown id in a condition', () => {
    expect(
      withChoice({
        visibility: {
          type: 'visibility',
          condition: { allOf: [{ isSelected: 'gone' }, { isSelected: 'c' }] },
        },
      }),
    ).toMatchObject([{ severity: 'warning', id: 'c' }]);
  });
});
