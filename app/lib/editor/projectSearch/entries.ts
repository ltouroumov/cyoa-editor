import type { ProjectMedia, ProjectStyles } from '~/lib/types/v2';
import type {
  ProjectGroup,
  ProjectVariable,
  ProjectWord,
} from '~/lib/types/v2/content';
import type { AnyObject, ChildObject } from '~/lib/types/v2/objects';
import type { ProjectScore } from '~/lib/types/v2/score';
import { isSwitch } from '~/lib/types/v2/switch';

export type SearchKind =
  | 'page'
  | 'row'
  | 'choice'
  | 'addon'
  | 'button'
  | 'score'
  | 'style'
  | 'image'
  | 'variable'
  | 'group'
  | 'word';

export type SearchEntry = {
  id: string;
  kind: SearchKind;
  /** What the result shows. */
  label: string;
  /** Name fields, without the id. */
  names: string[];
  /** Text fields. */
  text: string[];
};

export type SearchSource = {
  objects: Map<string, AnyObject>;
  children: Map<string, ChildObject[]>;
  scores: Map<string, ProjectScore>;
  groups: Map<string, ProjectGroup>;
  variables: Map<string, ProjectVariable>;
  words: Map<string, ProjectWord>;
  styles: ProjectStyles;
  media: ProjectMedia;
};

/** Files are not validated: only what can be sent to the worker is kept. */
const strings = (...values: unknown[]): string[] =>
  values
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .map(String)
    .filter((v) => v !== '');

function entry(
  id: string,
  kind: SearchKind,
  names: unknown[],
  text: unknown[],
  fallback?: string,
): SearchEntry {
  const kept = strings(...names);
  return {
    id,
    kind,
    label: kept[0] ?? fallback ?? id,
    names: kept,
    text: strings(...text),
  };
}

/** The objects under `@root`, depth first, in child order. */
function objectEntries({ objects, children }: SearchSource): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const seen = new Set<string>();

  const visit = (parentId: string, parentLabel?: string) => {
    for (const { id } of children.get(parentId) ?? []) {
      const object = objects.get(id);
      if (!object || seen.has(id)) continue;
      seen.add(id);
      const header = (object as { header?: { title?: string; text?: string } })
        .header;
      const added = entry(
        id,
        object.type,
        [object.name, header?.title],
        [header?.text],
        object.type === 'addon' ? parentLabel : undefined,
      );
      entries.push(added);
      visit(id, added.label);
    }
  };

  visit('@root');
  return entries;
}

const wordValues = ({ value }: ProjectWord): unknown[] =>
  isSwitch(value)
    ? [value.default, ...(value.cases ?? []).map((c) => c.value)]
    : [value];

/** Everything a project search looks at, as plain strings. */
export function collectSearchEntries(source: SearchSource): SearchEntry[] {
  const { scores, styles, media, variables, groups, words } = source;
  return [
    ...objectEntries(source),
    ...Array.from(scores.values(), (s) =>
      entry(s.id, 'score', [s.title], [s.unit, s.beforeText]),
    ),
    ...Object.values(styles.rules).map((s) =>
      entry(s.id, 'style', [s.name], [s.comment]),
    ),
    ...Object.values(media.images).map((i) =>
      entry(
        i.id,
        'image',
        [i.metadata?.title],
        [i.metadata?.author, i.metadata?.source, i.isRemote ? i.data : ''],
      ),
    ),
    ...Array.from(variables.values(), (v) =>
      entry(v.id, 'variable', [v.name], []),
    ),
    ...Array.from(groups.values(), (g) => entry(g.id, 'group', [g.name], [])),
    ...Array.from(words.values(), (w) =>
      entry(w.id, 'word', [w.name], wordValues(w)),
    ),
  ];
}
