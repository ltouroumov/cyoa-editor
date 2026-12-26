import type { ProjectObj, ProjectRow } from '~/lib/types/v1';

// `rowJustify` holds Vuetify `justify` values in legacy (V1) projects.
const JustifyClasses: Record<string, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  'space-around': 'justify-around',
  'space-between': 'justify-between',
};

export const rowJustifyClass = (justify?: string): string =>
  JustifyClasses[justify ?? 'start'] ?? 'justify-start';

// V2 has no equivalent of the `space-*` values, which fall back to the left.
export const rowItemAlign = (justify?: string): 'left' | 'center' | 'right' => {
  if (justify === 'center') return 'center';
  if (justify === 'end') return 'right';
  return 'left';
};

// `choicesShareTemplate` forces every choice in the row to the image-top
// template and the row's own width, as in legacy `imageCyoaViewer`.
export const resolveObjectTemplate = (row: ProjectRow): string | undefined =>
  row.choicesShareTemplate ? '1' : undefined;

export const resolveObjectWidth = (obj: ProjectObj, row: ProjectRow): string =>
  row.choicesShareTemplate || !obj.objectWidth
    ? row.objectWidth
    : obj.objectWidth;

// Not the choice numbering: for rows `2` puts the image on the right.
const RowTemplateClasses: Record<string, string> = {
  '2': 'row-template-right',
  '3': 'row-template-left',
  '4': 'row-template-bottom',
};

export const rowTemplateClass = (
  template: string | number | undefined,
  hasImage: boolean,
): string =>
  (hasImage && RowTemplateClasses[String(template)]) || 'row-template-top';

export const isHalfWidthRow = (row: ProjectRow): boolean => row.width === true;
