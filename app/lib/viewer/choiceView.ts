/** How a choice is laid out. */
import { isNotEmpty } from 'ramda';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { resolveObjectWidth } from '~/lib/viewer/layout/rowLayout';
import { ObjectHeights } from '~/lib/viewer/layout/sizes';

type HeightOptions = {
  width?: string;
  forceWidth?: string;
  allowOverflow?: boolean;
  showObjectOverflow?: boolean;
};

/** Object buttons are only ever unclickable, as in the legacy viewer. */
export const isUnclickable = (obj: ProjectObj): boolean =>
  obj.isNotSelectable || obj.isButtonObject === true;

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

export function objectTemplateClass(
  template: string | number,
  hasImage: boolean,
): string {
  // With nothing to put beside the text, a side layout is just the top one
  if (!hasImage) return 'obj-template-top';
  switch (String(template)) {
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
