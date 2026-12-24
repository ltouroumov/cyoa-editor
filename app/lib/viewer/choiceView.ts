/** How a choice is laid out and coloured. */
import { isNotEmpty, isNotNil } from 'ramda';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { ProjectStyles } from '~/lib/types/v1/styles';
import { resolveObjectWidth } from '~/lib/viewer/layout/rowLayout';
import { ObjectHeights } from '~/lib/viewer/layout/sizes';

export function objectBackgroundColor(
  obj: ProjectObj,
  row: ProjectRow,
  projectStyling?: ProjectStyles,
): string {
  if (obj.isPrivateStyling) {
    return obj.styling?.objectBgColorIsOn
      ? obj.styling.objectBgColor
      : 'transparent';
  }
  if (row.styling?.objectBgColorIsOn) {
    return row.styling.objectBgColor;
  }
  if (isNotNil(projectStyling) && projectStyling.objectBgColorIsOn) {
    return projectStyling.objectBgColor;
  }
  return 'transparent';
}

type HeightOptions = {
  width?: string;
  forceWidth?: string;
  allowOverflow?: boolean;
  showObjectOverflow?: boolean;
};

/** The class limiting the height of a choice, if it is limited. */
export function objectHeightClass(
  obj: ProjectObj,
  row: ProjectRow,
  { width, forceWidth, allowOverflow, showObjectOverflow }: HeightOptions,
): string | null {
  if (allowOverflow) return null;
  if (showObjectOverflow) return null;

  let objectSize = resolveObjectWidth(obj, {
    ...row,
    objectWidth: forceWidth ?? row.objectWidth,
  });
  if (width) {
    objectSize = width;
  }

  return objectSize in ObjectHeights ? ObjectHeights[objectSize] : 'mh-3';
}

export function objectTemplateClass(template: string | number): string {
  switch (template) {
    case '2':
      return 'obj-template-left';
    case '3':
      return 'obj-template-right';
    default:
      return 'obj-template-top';
  }
}

export const hasDetails = (obj: ProjectObj): boolean =>
  isNotEmpty(obj.text) || isNotEmpty(obj.addons);
