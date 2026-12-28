import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { variableLabel } from '~/lib/viewer/buttons/rules';

/**
 * What a requirement calls an id: a choice's title, or a variable's button
 * label. `null` for a variable without a label, which is left unnamed.
 *
 * @param variables every variable id of the project
 */
export const requirementName = (
  id: string,
  getObject: (id: string) => ProjectObj | undefined,
  rows: ProjectRow[],
  variables: string[],
): string | null => {
  const obj = getObject(id);
  if (obj) return obj.title;
  if (variables.includes(id)) return variableLabel(rows, id) || null;
  return '???';
};
