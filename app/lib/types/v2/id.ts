import { customAlphabet } from 'nanoid';

import { ObjectType } from '~/lib/types/v2/objects/base';

const genId = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8);

export function createId(
  type?: ObjectType | 'style' | 'media' | 'group' | 'variable' | 'word',
): string {
  switch (type) {
    case ObjectType.page:
      return `p.${genId()}`;
    case ObjectType.row:
      return `r.${genId()}`;
    case ObjectType.choice:
      return `c.${genId()}`;
    case ObjectType.addon:
      return `a.${genId()}`;
    case ObjectType.button:
      return `b.${genId()}`;
    case 'group':
      return `g.${genId()}`;
    case 'variable':
      return `v.${genId()}`;
    case 'word':
      return `w.${genId()}`;
    case 'style':
      return `s.${genId()}`;
    case 'media':
      return `m.${genId()}`;
    default:
      return genId();
  }
}
