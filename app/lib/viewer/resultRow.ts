/** What a legacy result row (`isResultRow`) lists. */
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { Selections } from '~/lib/types/viewer/selection';

export type ResultChoice = { obj: ProjectObj; row: ProjectRow };

/**
 * The selected choices in project order. With a `resultGroupId`, only those
 * that are in the group, or whose own row carries it.
 */
export function resultChoices(
  rows: ProjectRow[],
  selected: Selections,
  resultRow: ProjectRow,
): ResultChoice[] {
  const group = resultRow.resultGroupId;
  return rows.flatMap((row) =>
    row.objects
      .filter(
        (obj) =>
          obj.id in selected &&
          (!group ||
            row.resultGroupId === group ||
            (obj.groups ?? []).some(({ id }) => id === group)),
      )
      .map((obj) => ({ obj, row })),
  );
}
