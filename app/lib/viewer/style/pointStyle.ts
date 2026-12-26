import { color } from './values';

import type { PointType } from '~/lib/types/v1';

/**
 * The colour of a choice's score label, from its point type. Legacy gives a
 * negative raw value the "positive" colour, because a negative value is a gain.
 */
export const scoreColor = (
  value: number,
  pointType: PointType | undefined,
): string | undefined => {
  if (!pointType?.pointColorsIsOn) return undefined;
  return color(value < 0 ? pointType.positiveColor : pointType.negativeColor);
};
