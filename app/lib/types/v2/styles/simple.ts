import type { StyleType } from '~/lib/types/v2/styles/base';
import type { BaseStyle, StyleTarget } from '~/lib/types/v2/styles/index';

// CSS values are strings with their units.

export interface SimpleTextStyle {
  fontFamily?: string;
  fontSize?: string;
  textColor?: string;
  align?: 'left' | 'center' | 'right';
  margin?: string;
  padding?: string;
}

export interface SimpleBorderStyle {
  style?: string;
  width?: string;
  color?: string;
  radius?: string;
  overflow?: 'hidden' | 'visible';
}

export interface SimpleBackgroundStyle {
  color?: string;
  imageUrl?: string;
  gradient?: string;
}

export interface SimpleMarginStyle {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
}

export interface SimpleShadowStyle {
  x?: string;
  y?: string;
  blur?: string;
  color?: string;
}

export interface SimpleImageStyle {
  width?: string;
  margins?: SimpleMarginStyle;
  fit?: string;
  height?: string;
  border?: SimpleBorderStyle;
}

export interface SimpleFilterStyle {
  blur?: string;
  brightness?: string;
  contrast?: string;
  grayscale?: string;
  hue?: string;
  invert?: string;
  opacity?: string;
  saturate?: string;
  sepia?: string;
}

/** How a choice looks while it is selected, or blocked. */
export interface SimpleStateStyle {
  background?: SimpleBackgroundStyle;
  filters?: SimpleFilterStyle;
}

export interface SimpleHeaderStyle {
  margins?: SimpleMarginStyle;
  background?: SimpleBackgroundStyle;
  border?: SimpleBorderStyle;
  title?: SimpleTextStyle;
  text?: SimpleTextStyle;
  image?: SimpleImageStyle;
  shadow?: SimpleShadowStyle;
}

export interface SimpleContentsStyle {
  margins?: SimpleMarginStyle;
  layout?: 'list' | 'grid';
  gap?: string;
}

/**
 * Simple project style framework
 * UI-based configuration with limited scope
 */
export interface SimpleStyle extends BaseStyle {
  type: StyleType.simple;
}

export interface SimplePageStyle extends SimpleStyle {
  target: StyleTarget.page;

  header?: {
    margins?: SimpleMarginStyle;
    background?: SimpleBackgroundStyle;
  };
  contents?: SimpleContentsStyle;
  background?: SimpleBackgroundStyle;
}

export interface SimpleRowStyle extends SimpleStyle {
  target: StyleTarget.row;

  header?: SimpleHeaderStyle;
  contents?: SimpleContentsStyle & { equalHeight?: boolean };
  // The strip of page behind the row
  body?: {
    margins?: SimpleMarginStyle;
    background?: SimpleBackgroundStyle;
  };
}

export interface SimpleChoiceStyle extends SimpleStyle {
  target: StyleTarget.choice;

  header?: SimpleHeaderStyle;
  contents?: SimpleContentsStyle;
  multiSelect?: SimpleTextStyle;
  selected?: SimpleStateStyle;
  blocked?: SimpleStateStyle & { hidden?: boolean };
}

export interface SimpleAddonStyle extends SimpleStyle {
  target: StyleTarget.addon;

  title?: SimpleTextStyle;
  text?: SimpleTextStyle;
}

export interface SimpleButtonStyle extends SimpleStyle {
  target: StyleTarget.button;

  margins?: SimpleMarginStyle;
  background?: SimpleBackgroundStyle;
  border?: SimpleBorderStyle;
  text?: SimpleTextStyle;
}

/** A score's label on a choice. */
export interface SimpleScoreStyle extends SimpleStyle {
  target: StyleTarget.score;

  text?: SimpleTextStyle;
  gain?: SimpleTextStyle;
  cost?: SimpleTextStyle;
}

export interface SimpleScoreBarStyle extends SimpleStyle {
  target: StyleTarget.scoreBar;

  text?: SimpleTextStyle;
  background?: SimpleBackgroundStyle;
  margins?: SimpleMarginStyle;
  padding?: string;
  positiveColor?: string;
  negativeColor?: string;
}

export type AnySimpleStyle =
  | SimplePageStyle
  | SimpleRowStyle
  | SimpleChoiceStyle
  | SimpleAddonStyle
  | SimpleButtonStyle
  | SimpleScoreStyle
  | SimpleScoreBarStyle;
