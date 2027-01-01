import { describe, expect, it } from 'vitest';

import { collectSearchEntries } from '~/lib/editor/projectSearch/entries';

const map = (...items: any[]) => new Map(items.map((i) => [i.id, i]));

const source = () =>
  ({
    objects: map(
      { id: 'p', type: 'page', name: 'Start' },
      { id: 'r', type: 'row', name: 'Weapons', header: { title: '' } },
      {
        id: 'c',
        type: 'choice',
        name: 'Sword',
        header: { title: 'Blade', text: '<p>Sharp</p>' },
        components: {
          price: { scores: [{ line: { beforeText: 'Costs' } }] },
        },
      },
      { id: 'a', type: 'addon', name: '', header: { title: '' } },
      { id: 'lost', type: 'choice', name: 'Lost', header: {} },
    ),
    children: new Map([
      ['@root', [{ id: 'p' }]],
      ['p', [{ id: 'r' }]],
      ['r', [{ id: 'c' }]],
      ['c', [{ id: 'a' }]],
    ]),
    scores: map({ id: 's', title: 'Points', unit: 'SP', beforeText: 'Cost:' }),
    styles: { rules: { st: { id: 'st', name: 'Fire', comment: 'Red' } } },
    media: {
      images: {
        m1: {
          id: 'm1',
          isRemote: false,
          data: 'data:image/png;base64,AAAA',
          metadata: { title: 'Local', author: 'Ann', source: 'Book' },
        },
        m2: {
          id: 'm2',
          isRemote: true,
          data: 'https://example.com/dragon.png',
          metadata: {},
        },
      },
    },
    words: map({
      id: 'w',
      name: 'Hero',
      value: {
        default: 'default value',
        cases: [{ id: '1', when: { always: true }, value: 'case value' }],
      },
    }),
    variables: map({ id: 'v', name: 'Hard mode' }),
    groups: map({ id: 'g', name: 'Magic' }),
  }) as any;

describe('collectSearchEntries', () => {
  const entries = collectSearchEntries(source());
  const byId = (id: string) => entries.find((e) => e.id === id);

  it('lists objects in tree order, then everything else', () => {
    expect(entries.map((e) => e.id)).toEqual([
      ...['p', 'r', 'c', 'a', 's', 'st'],
      ...['m1', 'm2', 'v', 'g', 'w'],
    ]);
  });

  it('takes names and text, without score line captions', () => {
    expect(byId('c')).toEqual({
      id: 'c',
      kind: 'choice',
      label: 'Sword',
      names: ['Sword', 'Blade'],
      text: ['<p>Sharp</p>'],
    });
    expect(byId('s')!.text).toEqual(['SP', 'Cost:']);
    expect(byId('w')!.text).toEqual(['default value', 'case value']);
    expect(JSON.stringify(entries)).not.toContain('Costs');
  });

  it('shows an unnamed addon under its parent name', () => {
    expect(byId('a')!.label).toBe('Sword');
  });

  it('takes the URL of a remote image only', () => {
    expect(byId('m1')!.text).toEqual(['Ann', 'Book']);
    expect(byId('m2')!.text).toEqual(['https://example.com/dragon.png']);
    expect(JSON.stringify(entries)).not.toContain('base64');
  });

  it('survives missing fields and child cycles', () => {
    const broken = source();
    broken.objects.set('n', { id: 'n', type: 'choice' });
    broken.children.set('r', [{ id: 'n' }, { id: 'p' }, { id: 'gone' }]);
    broken.media.images = { m: { id: 'm' } };

    const result = collectSearchEntries(broken);

    expect(result.filter((e) => e.id === 'p')).toHaveLength(1);
    expect(result.find((e) => e.id === 'n')!.label).toBe('n');
    expect(result.find((e) => e.id === 'm')!.text).toEqual([]);
  });
});
