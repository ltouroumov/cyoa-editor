/** The cross-references a schema cannot check. */
import { P, match } from 'ts-pattern';

import { navigationPageIds } from '~/lib/editor/pages';
import type { Project } from '~/lib/types/v2';
import type { ConditionTerm, ValueRef } from '~/lib/types/v2/condition';
import type { AnyObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  BUTTON_ACTIONS,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';
import type { PageType } from '~/lib/types/v2/objects/page';
import { type Switch, isSwitch } from '~/lib/types/v2/switch';

export type ProjectIssue = {
  severity: 'error' | 'warning';
  id: string;
  message: string;
};

type RefKind = 'object' | 'choice' | 'count' | 'score' | 'variable';
type OnRef = (kind: RefKind, id: string) => void;

export function validateProject(project: Project): ProjectIssue[] {
  const { content, config, styles, media } = project;
  const issues: ProjectIssue[] = [];
  const error = (id: string, message: string) =>
    issues.push({ severity: 'error', id, message });

  const objectType = (id: string) => content.objects[id]?.type;
  const exists: Record<RefKind, (id: string) => boolean> = {
    object: (id) => id in content.objects,
    choice: (id) => objectType(id) === ObjectType.choice,
    count: (id) => id in content.objects || id in content.groups,
    score: (id) => id in content.scores,
    variable: (id) => id in content.variables,
  };

  // Conditions only warn: an unknown ID in one is just never true.
  const condition = (holder: string, term: ConditionTerm | undefined) => {
    if (term === undefined) return;
    walk(term, (kind, id) => {
      if (exists[kind](id)) return;
      issues.push({
        severity: 'warning',
        id: holder,
        message: `A condition refers to "${id}", which does not exist.`,
      });
    });
  };
  const switched = <T>(
    holder: string,
    value: Switch<T> | undefined,
    each: (value: T) => void,
  ) => {
    if (value === undefined) return;
    if (!isSwitch(value)) return each(value);

    each(value.default);
    for (const { when, value: result } of value.cases) {
      condition(holder, when);
      each(result);
    }
  };

  const need = (holder: string, found: boolean, what: string, id: string) => {
    if (!found) error(holder, `Unknown ${what} "${id}".`);
  };
  const needStyle = (holder: string, id: string) =>
    need(holder, id in styles.rules, 'style', id);
  const needImage = (holder: string, id: string) =>
    need(holder, id in media.images, 'image', id);
  const needScore = (holder: string, id: string) =>
    need(holder, id in content.scores, 'score', id);
  const needGroup = (holder: string, id: string) =>
    need(holder, id in content.groups, 'group', id);

  const checkObject = (key: string, object: AnyObject) => {
    for (const style of object.styles ?? []) needStyle(key, style);
    if (object.type === ObjectType.page) {
      condition(key, object.requirements.display);
      condition(key, object.requirements.choices);
      return;
    }
    if (object.header?.image) needImage(key, object.header.image);

    if (object.type === ObjectType.row) {
      const { display, choices, allowedChoices } = object.requirements;
      condition(key, display);
      condition(key, choices);
      switched(key, allowedChoices, () => {});
    }

    const components = object.components;
    const price = components[ComponentType.Scores];
    for (const score of price?.scores ?? []) {
      switched(key, score.line, (line) => {
        if (line) needScore(key, line.scoreId);
      });
    }

    condition(key, components[ComponentType.Visibility]?.condition);
    condition(key, components[ComponentType.Granted]?.when);
    const requirements = components[ComponentType.Requirements];
    for (const requirement of requirements?.requirements ?? []) {
      condition(key, requirement.activeWhen);
      condition(key, { allOf: requirement.terms });
    }

    const counter = components[ComponentType.MultiSelect]?.counterScoreId;
    if (counter !== undefined) needScore(key, counter);

    for (const id of components[ComponentType.Groups]?.groupIds ?? []) {
      needGroup(key, id);
    }
    for (const id of components[ComponentType.BackpackView]?.groupIds ?? []) {
      needGroup(key, id);
    }
    for (const id of components[ComponentType.Grants]?.targets ?? []) {
      need(key, exists.choice(id), 'target', id);
    }
    for (const id of components[ComponentType.Excludes]?.targets ?? []) {
      const found =
        exists.choice(id) ||
        objectType(id) === ObjectType.row ||
        id in content.groups;
      need(key, found, 'target', id);
    }

    const limits = components[ComponentType.AdjustLimit]?.limits ?? [];
    const rows = components[ComponentType.Draw]?.rows ?? [];
    for (const id of [...limits.map((limit) => limit.rowId), ...rows]) {
      need(key, objectType(id) === ObjectType.row, 'row', id);
    }

    const factors = components[ComponentType.MultiplyScore]?.factors ?? [];
    for (const { scoreId, by } of factors) {
      needScore(key, scoreId);
      if (typeof by !== 'number') needScore(key, by.score);
    }

    const roll = components[ComponentType.RollScore];
    if (roll) needScore(key, roll.scoreId);
    const toggle = components[ComponentType.Toggle];
    if (toggle) {
      const id = toggle.variableId;
      need(key, exists.variable(id), 'variable', id);
    }

    if (object.type === ObjectType.button) {
      const actions = BUTTON_ACTIONS.filter((type) => type in components);
      if (actions.length !== 1) {
        error(key, 'A button needs exactly one action.');
      }
    }
  };

  // Keys, and IDs shared between dictionaries
  const seen = new Set<string>();
  const dictionaries: Record<string, { id: string }>[] = [
    content.objects,
    content.scores,
    content.groups,
    content.variables,
    content.words,
    styles.rules,
    media.images,
  ];
  for (const dictionary of dictionaries) {
    for (const [key, entry] of Object.entries(dictionary)) {
      if (entry.id !== key)
        error(key, `Stored under "${key}" as "${entry.id}".`);
      if (seen.has(key)) error(key, `The ID "${key}" is used twice.`);
      seen.add(key);
    }
  }

  for (const [parent, children] of Object.entries(content.children)) {
    for (const { id } of children) {
      need(parent, id in content.objects, 'child', id);
    }
  }
  // Each page must exist, have the type of its place, and be placed only once.
  const place = (ids: string[], pageType: PageType, where: string) => {
    const placed = new Set<string>();
    for (const id of ids) {
      const object = content.objects[id];
      if (!object) {
        need(id, false, 'page', id);
        continue;
      }
      if (object.type !== ObjectType.page || object.pageType !== pageType) {
        error(id, `Only a ${pageType} page can be ${where}.`);
      }
      if (placed.has(id)) error(id, `The page "${id}" is ${where} twice.`);
      placed.add(id);
    }
  };
  place([config.pages.start], 'main', 'the start page');
  place(
    navigationPageIds(config.pages.navigation),
    'main',
    'in the navigation',
  );
  place(
    config.backpack.tabs.map((tab) => tab.page),
    'backpack',
    'in the backpack',
  );
  if (config.backpack.tabs.length === 0) {
    error('backpack', 'The backpack needs at least one tab.');
  }

  for (const [target, id] of Object.entries(styles.defaults)) {
    if (!id.startsWith('@default.')) needStyle(target, id);
  }

  for (const [key, object] of Object.entries(content.objects)) {
    checkObject(key, object);
  }

  for (const [key, score] of Object.entries(content.scores)) {
    for (const style of score.styles ?? []) needStyle(key, style);
    if (score.icon) needImage(key, score.icon.imageId);
    condition(key, score.activeWhen);
    switched(key, score.defaultValue, () => {});

    if (isSwitch(score.defaultValue)) {
      const comparesScores = score.defaultValue.cases.some(({ when }) => {
        let found = false;
        walk(when, (kind) => {
          if (kind === 'score') found = true;
        });
        return found;
      });
      if (comparesScores) {
        error(key, 'A starting value cannot depend on a score.');
      }
    }
  }

  for (const [key, word] of Object.entries(content.words)) {
    switched(key, word.value, () => {});
  }

  return issues;
}

/** Calls `onRef` for every ID a condition mentions. */
function walk(term: ConditionTerm, onRef: OnRef): void {
  const visit = (child: ConditionTerm) => walk(child, onRef);
  const value = (ref: ValueRef) => {
    if (typeof ref === 'number') return;
    if ('score' in ref) onRef('score', ref.score);
    else onRef('count', ref.count);
  };

  match(term)
    .with({ allOf: P.select() }, (terms) => terms.forEach(visit))
    .with({ anyOf: P.select() }, (terms) => terms.forEach(visit))
    .with({ not: P.select() }, visit)
    .with({ if: P._ }, (branch) => {
      visit(branch.if);
      visit(branch.then);
      if (branch.else) visit(branch.else);
    })
    .with({ isSelected: P.string }, (t) => onRef('object', t.isSelected))
    .with({ isNotSelected: P.string }, (t) => onRef('object', t.isNotSelected))
    .with({ isSet: P.string }, (t) => onRef('variable', t.isSet))
    .with({ compare: P._ }, ({ compare: [left, , right] }) => {
      value(left);
      value(right);
    })
    .with({ always: true }, () => {})
    .exhaustive();
}
