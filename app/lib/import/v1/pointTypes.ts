import { selectionTerm } from '~/lib/import/condition';
import type { ImportContext } from '~/lib/import/v1/context';
import { convertPointColors } from '~/lib/import/v1/style';
import type { PointType } from '~/lib/types/v1';
import type { ProjectScore } from '~/lib/types/v2/score';
import { iconPlacement } from '~/lib/viewer/style/pointStyle';

export function convertPointTypes(ctx: ImportContext): void {
  for (const pointType of ctx.legacy.pointTypes) {
    const score = convertPointType(ctx, pointType);
    ctx.data.content.scores[score.id] = score;
  }
}

function convertPointType(
  ctx: ImportContext,
  pointType: PointType,
): ProjectScore {
  const score: ProjectScore = {
    id: ctx.ids.of(pointType),
    title: pointType.name,
    unit: pointType.afterText,
    defaultValue: pointType.startingSum,
  };

  if (pointType.beforeText) score.beforeText = pointType.beforeText;
  if (pointType.activatedId) {
    score.activeWhen = selectionTerm(pointType.activatedId, ctx.refs);
  }
  if (pointType.belowZeroNotAllowed) score.minValue = 0;
  if (pointType.plussOrMinusAdded) {
    score.sign = pointType.plussOrMinusInverted ? 'inverted' : 'natural';
  }

  if (pointType.iconIsOn) {
    const image = pointType.image ?? '';
    const imageId = ctx.addImage(
      { image, imageIsUrl: false, imageLink: '' },
      pointType.name,
    );
    if (imageId) {
      score.icon = {
        imageId,
        ...(pointType.iconWidth ? { width: pointType.iconWidth } : {}),
        ...(pointType.iconHeight ? { height: pointType.iconHeight } : {}),
        placement: iconPlacement(pointType),
      };
    }
  }

  const colors = convertPointColors(pointType);
  if (colors) score.styles = ctx.addStyles([colors]);

  return score;
}
