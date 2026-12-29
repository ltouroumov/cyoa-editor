/** What every V1 converter shares. */
import { clone } from 'ramda';

import { BACKPACK_PAGE_ID, DefaultProject } from '~/lib/editor/defaults';
import { type IdMap, buildIds, isScoreWord } from '~/lib/import/v1/ids';
import type { V1Refs } from '~/lib/import/v1/refs';
import { createTokenizer } from '~/lib/import/v1/words';
import type { ImportWarning, Warn } from '~/lib/import/warnings';
import type { HasImage, Project as V1Project } from '~/lib/types/v1';
import type { Project } from '~/lib/types/v2';
import { createId } from '~/lib/types/v2/id';
import type { AnySimpleStyle } from '~/lib/types/v2/styles';

export interface ImportContext {
  legacy: V1Project;
  /** The project being built. */
  data: Project;
  ids: IdMap;
  refs: V1Refs;
  warn: Warn;
  /** Writes word tokens as `{{id}}`. */
  text(value: string): string;
  /** The media ID of an image, or `undefined` when there is none. */
  addImage(source: HasImage, title: string): string | undefined;
  /** Stores the rules and returns their IDs. */
  addStyles(rules: AnySimpleStyle[]): string[];
}

/** A project with nothing in it: the defaults are for new projects only. */
const emptyProject = (): Project => ({
  formatVersion: DefaultProject.formatVersion,
  content: {
    objects: {},
    children: {},
    scores: {},
    groups: {},
    variables: {},
    words: {},
  },
  config: clone({
    pages: { main: '@default' },
    backpack: { page: BACKPACK_PAGE_ID },
  }),
  styles: { rules: {}, defaults: {} },
  media: { images: {} },
  clipboard: [],
});

function wordTokens(legacy: V1Project, ids: IdMap): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const { id } of legacy.words ?? []) {
    if (id === '') continue;
    const target = isScoreWord(legacy, id)
      ? ids.ref('score', id)
      : ids.ref('word', id);
    tokens.set(id, target!);
  }
  return tokens;
}

export function createContext(legacy: V1Project): {
  ctx: ImportContext;
  warnings: ImportWarning[];
} {
  const warnings: ImportWarning[] = [];
  const warn: Warn = (warning) => warnings.push(warning);
  const ids = buildIds(legacy, warn);
  const data = emptyProject();

  const refs: V1Refs = {
    choice: (id) => ids.ref('choice', id) ?? id,
    score: (id) => ids.ref('score', id),
    variable: (id) => ids.ref('variable', id),
  };

  const ctx: ImportContext = {
    legacy,
    data,
    ids,
    refs,
    warn,
    text: createTokenizer(wordTokens(legacy, ids)),
    addImage(source, title) {
      if (!source.image) return undefined;

      const id = createId('media');
      data.media.images[id] = {
        id,
        isRemote: !source.image.startsWith('data:'),
        data: source.image,
        metadata: {
          title,
          ...(source.imageSourceTooltip
            ? { source: source.imageSourceTooltip }
            : {}),
        },
      };
      return id;
    },
    addStyles(rules) {
      for (const rule of rules) data.styles.rules[rule.id] = rule;
      return rules.map((rule) => rule.id);
    },
  };

  return { ctx, warnings };
}
