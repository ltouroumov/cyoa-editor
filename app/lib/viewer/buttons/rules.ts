/** How a button row's settings are read. Project files are not validated. */
import type { Project, ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { ButtonState } from '~/lib/types/viewer/selection';

export type ButtonKind = 'points' | 'roll' | 'variable';

export const buttonKind = (row: ProjectRow): ButtonKind => {
  if (row.buttonTypeRadio === 'sumaddon' && row.btnPointAddon) return 'points';
  return row.buttonRandom ? 'roll' : 'variable';
};

export const emptyButtonState = (): ButtonState => ({
  variables: [],
  amounts: {},
});

const variableButtons = (rows: ProjectRow[]): ProjectRow[] =>
  rows.filter(
    (row) =>
      row.isButtonRow && buttonKind(row) === 'variable' && !!row.buttonId,
  );

export function variableIds({
  rows,
  variables,
}: Pick<Project, 'rows' | 'variables'>): string[] {
  const choices = new Set(
    rows.flatMap((row) => row.objects.map((obj) => obj.id)),
  );
  const ids = [
    ...(variables ?? []).map((variable) => variable.id),
    ...variableButtons(rows).map((row) => row.buttonId!),
  ];
  return [...new Set(ids)].filter((id) => !!id && !choices.has(id));
}

export const variableLabel = (
  rows: ProjectRow[],
  id: string,
): string | undefined =>
  variableButtons(rows).find((row) => row.buttonId === id)?.buttonText;

const toNumber = (value: unknown, fallback: number): number => {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

export const drawCount = (row: ProjectRow): number =>
  Math.max(toNumber(row.buttonRandomNumber, 1), 0);

export const choiceWeight = (obj: ProjectObj): number =>
  Math.max(toNumber(obj.randomWeight, 100), 0);

export const rollRange = (row: ProjectRow): [number, number] => {
  const min = toNumber(row.randomMin, 0);
  const max = toNumber(row.randomMax, 0);
  return min <= max ? [min, max] : [max, min];
};
