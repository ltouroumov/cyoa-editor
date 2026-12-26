import type { ObjAddon, ProjectObj, ProjectRow, Word } from '~/lib/types/v1';
import type { PackRow } from '~/lib/types/viewer/backpack';
import type { Selections } from '~/lib/types/viewer/selection';

export type Expand = (text: string) => string;

export const noExpand: Expand = (text) => text;

type WordInput = {
  words: Word[] | undefined;
  selected: Selections;
  points: Record<string, number>;
  getObject: (id: string) => ProjectObj | undefined;
};

/**
 * The phrase each word stands for: a point total for a word named after a point
 * type, else the phrase of the most recently selected choice that changes it,
 * else its default.
 */
export function resolveWordValues({
  words,
  selected,
  points,
  getObject,
}: WordInput): Record<string, string> {
  if (!words?.length) return {};

  const changed: Record<string, string> = {};
  // Selection keys are in the order the choices were selected.
  for (const id of Object.keys(selected)) {
    const obj = getObject(id);
    if (obj?.textfieldIsOn && obj.idOfTheTextfieldWord) {
      changed[obj.idOfTheTextfieldWord] = String(obj.wordChangeSelect ?? '');
    }
  }

  return Object.fromEntries(
    words
      .filter((word) => !!word.id)
      .map(({ id, replaceText }) => [
        id,
        String(points[id] ?? changed[id] ?? replaceText ?? ''),
      ]),
  );
}

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function createExpander(values: Record<string, string>): Expand {
  const tokens = Object.keys(values).sort((a, b) => b.length - a.length);
  if (tokens.length === 0) return noExpand;

  const pattern = new RegExp(tokens.map(escapeRegExp).join('|'), 'g');
  // `active` holds the tokens being expanded, so that phrases cannot loop.
  const expand = (text: string, active: ReadonlySet<string>): string =>
    text.replace(pattern, (token) =>
      active.has(token)
        ? token
        : expand(values[token], new Set(active).add(token)),
    );

  return (text) => expand(text, new Set());
}

const expandAddon = (addon: ObjAddon, expand: Expand): ObjAddon => ({
  ...addon,
  title: expand(addon.title),
  text: expand(addon.text),
});

export const expandObject = (obj: ProjectObj, expand: Expand): ProjectObj => ({
  ...obj,
  title: expand(obj.title),
  text: expand(obj.text),
  addons: obj.addons.map((addon) => expandAddon(addon, expand)),
});

export const expandRow = (row: ProjectRow, expand: Expand): ProjectRow => ({
  ...row,
  title: expand(row.title),
  titleText: row.titleText === undefined ? undefined : expand(row.titleText),
});

export const expandPackRows = (
  packRows: PackRow[],
  expand: Expand,
): PackRow[] =>
  packRows.map((entry) => ({
    ...entry,
    packRow: expandRow(entry.packRow, expand),
    choices: entry.choices.map((choice) => ({
      ...choice,
      obj: expandObject(choice.obj, expand),
      addons: choice.addons.map((addon) => expandAddon(addon, expand)),
    })),
  }));
