/**
 * V1 IDs as V2 IDs. V1 has one namespace per kind of thing and V2 one for the
 * whole project, so an ID used twice is renamed on one of its users.
 */
import { BACKPACK_PAGE_ID, BACKPACK_VIEW_ID } from '~/lib/editor/defaults';
import type { Warn } from '~/lib/import/warnings';
import type { ObjAddon, Project as V1Project } from '~/lib/types/v1';
import { createId } from '~/lib/types/v2/id';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { variableIds } from '~/lib/viewer/buttons/rules';

export type V1Kind =
  'choice' | 'row' | 'score' | 'group' | 'variable' | 'word' | 'backpackRow';

export interface IdMap {
  /** The ID of this very entity. */
  of(entity: { id?: string }): string;
  /** What a V1 reference means. `undefined`: nothing has that ID. */
  ref(kind: V1Kind, id: string): string | undefined;
}

type Entity = { id: string };

const NewIds: Record<V1Kind, Parameters<typeof createId>[0]> = {
  choice: ObjectType.choice,
  row: ObjectType.row,
  score: undefined,
  group: 'group',
  variable: 'variable',
  word: 'word',
  backpackRow: ObjectType.row,
};

const RESERVED = ['@root', '@default', BACKPACK_PAGE_ID, BACKPACK_VIEW_ID];

/** Declared groups, then those that only rows or choices mention. */
export function groupIds(project: V1Project): string[] {
  const rows = [...project.rows, ...project.backpack];
  const ids = [
    ...project.groups.map((group) => group.id),
    ...rows.map((row) => row.resultGroupId),
    ...project.rows.flatMap((row) =>
      row.objects.flatMap((obj) => obj.groups.map((group) => group.id)),
    ),
  ];
  return [...new Set(ids)].filter((id) => id !== '');
}

/** A word named after a point type stands for its total, and is not a word. */
export const isScoreWord = (project: V1Project, id: string): boolean =>
  project.pointTypes.some((pointType) => pointType.id === id);

export function buildIds(project: V1Project, warn: Warn): IdMap {
  const taken = new Set(RESERVED);
  const byEntity = new Map<object, string>();
  const byKind = new Map<V1Kind, Map<string, string>>();

  const newId = (kind: V1Kind, id: string) => {
    const renamed = createId(NewIds[kind]);
    warn({
      code: 'id-renamed',
      objectId: renamed,
      message: `The ID "${id}" was used twice. One ${kind} using it is now "${renamed}".`,
    });
    return renamed;
  };

  const claim = (kind: V1Kind, entities: Entity[]) => {
    const references = new Map<string, string>();
    byKind.set(kind, references);

    for (const [id, sharing] of Map.groupBy(entities, (e) => e.id)) {
      // The last one keeps the ID and receives references, as in the viewer.
      const last = sharing.at(-1)!;
      let kept = id;
      // Braces would end a `{{id}}` reference; nobody refers to a word by ID.
      if (kind === 'word' && /[{}]/.test(id)) kept = createId(NewIds.word);
      else if (taken.has(id)) kept = newId(kind, id);

      for (const entity of sharing) {
        const assigned = entity === last ? kept : newId(kind, id);
        byEntity.set(entity, assigned);
        taken.add(assigned);
      }
      references.set(id, kept);
    }
  };

  const choices = project.rows.flatMap((row) => row.objects);
  claim('choice', choices);
  claim('row', project.rows);
  claim('score', project.pointTypes);

  const declared = new Map(project.groups.map((group) => [group.id, group]));
  claim('group', [
    // Every declared one, duplicates included, then the undeclared.
    ...project.groups.filter((group) => group.id !== ''),
    ...groupIds(project)
      .filter((id) => !declared.has(id))
      .map((id) => ({ id })),
  ]);

  claim(
    'variable',
    variableIds(project).map((id) => ({ id })),
  );
  claim(
    'word',
    (project.words ?? []).filter(
      (word) => word.id !== '' && !isScoreWord(project, word.id),
    ),
  );
  claim('backpackRow', project.backpack);

  // Nothing refers to an addon, so a taken ID is replaced without a word.
  const addons: ObjAddon[] = choices.flatMap((obj) => obj.addons);
  for (const addon of addons) {
    const free = addon.id && !taken.has(addon.id);
    const assigned = free ? addon.id! : createId(ObjectType.addon);
    byEntity.set(addon, assigned);
    taken.add(assigned);
  }

  return {
    of: (entity) => byEntity.get(entity)!,
    ref: (kind, id) => byKind.get(kind)?.get(id),
  };
}
