import {
  backgroundUrl,
  border,
  borderRadius,
  color,
  dropShadow,
  filterValue,
  filters,
  font,
  gradient,
  isOn,
  length,
  num,
  text,
  toggled,
} from './values';

import type {
  ObjStyles,
  ProjectStyles,
  RowStyles,
} from '~/lib/types/v1/styles';

/** CSS variable name to the function building its value. */
export type Variables<T> = Record<`--${string}`, (s: T) => string>;

const isGrey = (filter: string): boolean => filter.startsWith('grayscale(');

export const projectVariables: Variables<ProjectStyles> = {
  '--project-bg-image': (s) => backgroundUrl(s, 'backgroundImage') ?? 'none',
};

const colour = (s: ProjectStyles, key: keyof ProjectStyles): string =>
  color(s[key]) ?? 'initial';

/**
 * White is the legacy default for the point bar. Legacy paints its whole bar
 * with it; on the dark strip here it is an ugly box, so it counts as unset.
 */
const isWhiteBar = (s: ProjectStyles): boolean =>
  /^#(fff|ffffff(ff)?)$/i.test(color(s.barBackgroundColor) ?? '');

/** A colour of the bar itself, which only makes sense with its background. */
const barColour = (
  s: ProjectStyles,
  key: keyof ProjectStyles,
  orElse: string,
): string => (isWhiteBar(s) ? orElse : colour(s, key));

export const barVariables: Variables<ProjectStyles> = {
  '--bar-font': (s) => font(s, 'barTextFont'),
  '--bar-size': (s) => length(s, 'barTextSize', 'px'),
  '--bar-color': (s) => barColour(s, 'barTextColor', 'initial'),
  '--bar-text-margin': (s) => length(s, 'barTextMargin', 'px'),
  '--bar-text-padding': (s) => length(s, 'barTextPadding', 'px'),
  '--bar-bg-color': (s) => barColour(s, 'barBackgroundColor', 'transparent'),
  '--bar-margin': (s) => length(s, 'barMargin', 'px'),
  '--bar-padding': (s) => length(s, 'barPadding', 'px'),
  '--bar-pos-color': (s) => colour(s, 'barPointPos'),
  '--bar-neg-color': (s) => colour(s, 'barPointNeg'),
};

/** The page background a row with its own style paints behind itself. */
export const rowBodyVariables: Variables<RowStyles> = {
  '--row-body-bg-color': (s) => text(s, 'backgroundColor'),
  '--row-body-bg-image': (s) => backgroundUrl(s, 'backgroundImage') ?? 'none',
};

const bodyMargin = (s: RowStyles): string => {
  const [top, sides, bottom] = [
    'rowBodyMarginTop',
    'rowBodyMarginSides',
    'rowBodyMarginBottom',
  ].map((key) => num(s, key));
  if ([top, sides, bottom].every((v) => v === undefined)) return 'initial';
  return `${top ?? 0}px ${sides ?? 0}% ${bottom ?? 0}px ${sides ?? 0}%`;
};

export const rowVariables: Variables<RowStyles> = {
  '--row-title-font': (s) => font(s, 'rowTitle'),
  '--row-title-size': (s) => length(s, 'rowTitleTextSize', '%'),
  '--row-title-align': (s) => text(s, 'rowTitleAlign'),
  '--row-title-color': (s) => text(s, 'rowTitleColor'),
  '--row-text-font': (s) => font(s, 'rowText'),
  '--row-text-align': (s) => text(s, 'rowTextAlign'),
  '--row-text-size': (s) => length(s, 'rowTextTextSize', '%'),
  '--row-text-color': (s) => text(s, 'rowTextColor'),
  '--row-text-padding-x': (s) => length(s, 'rowTextPaddingX', 'px'),
  '--row-text-padding-y': (s) => length(s, 'rowTextPaddingY', '%'),
  '--row-image-width': (s) => length(s, 'rowImageWidth', '%'),
  '--row-image-margin-top': (s) => length(s, 'rowImageMarginTop', '%'),
  '--row-image-margin-bottom': (s) => length(s, 'rowImageMarginBottom', '%'),
  '--row-img-border': (s) => border(s, 'rowImgBorder'),
  '--row-img-border-radius': (s) => borderRadius(s, 'rowImgBorder'),
  '--row-img-overflow': (s) =>
    isOn(s, 'rowImgOverflowIsOn') ? 'hidden' : 'initial',
  '--row-bg-color': (s) =>
    toggled(s, 'rowBgColorIsOn', 'rowBgColor', 'transparent'),
  '--row-bg-image': (s) =>
    gradient(s, 'rowGradientIsOn', 'rowGradient') ??
    backgroundUrl(s, 'rowBackgroundImage') ??
    'none',
  '--row-margin': (s) => length(s, 'rowMargin', '%'),
  '--row-border': (s) => border(s, 'rowBorder'),
  '--row-border-radius': (s) => borderRadius(s, 'rowBorder'),
  '--row-body-margin': bodyMargin,
  '--row-filter': (s) => filterValue(dropShadow(s, 'row')),
  '--row-overflow': (s) => (isOn(s, 'rowOverflowIsOn') ? 'hidden' : 'initial'),
};

export const objVariables: Variables<ObjStyles> = {
  '--obj-title-font': (s) => font(s, 'objectTitle'),
  '--obj-title-size': (s) => length(s, 'objectTitleTextSize', '%'),
  '--obj-title-align': (s) => text(s, 'objectTitleAlign'),
  '--obj-title-color': (s) => text(s, 'objectTitleColor'),
  '--obj-text-font': (s) => font(s, 'objectText'),
  '--obj-text-align': (s) => text(s, 'objectTextAlign'),
  '--obj-text-size': (s) => length(s, 'objectTextTextSize', '%'),
  '--obj-text-color': (s) => text(s, 'objectTextColor'),
  '--obj-text-padding': (s) => {
    const padding = num(s, 'objectTextPadding');
    return padding === undefined ? '0.75rem' : `max(${padding}px, 0.75rem)`;
  },
  '--obj-image-width': (s) =>
    num(s, 'objectImageWidth') === undefined
      ? '100%'
      : length(s, 'objectImageWidth', '%'),
  '--obj-image-margin-top': (s) => length(s, 'objectImageMarginTop', 'px'),
  '--obj-image-margin-bottom': (s) =>
    length(s, 'objectImageMarginBottom', 'px'),
  '--obj-img-object-fit': (s) =>
    toggled(
      s,
      'objectImgObjectFillIsOn',
      'objectImgObjectFillStyle',
      'contain',
    ),
  '--obj-img-object-height': (s) => {
    const height = num(s, 'objectImgObjectFillHeight');
    return isOn(s, 'objectImgObjectFillIsOn') && height
      ? `${height}px`
      : 'auto';
  },
  '--obj-img-border': (s) => border(s, 'objectImgBorder'),
  '--obj-img-border-radius': (s) => borderRadius(s, 'objectImgBorder'),
  '--obj-img-overflow': (s) =>
    isOn(s, 'objectImgOverflowIsOn') ? 'hidden' : 'clip',
  '--obj-overflow': (s) =>
    isOn(s, 'objectOverflowIsOn') ? 'hidden' : 'visible',
  '--obj-multi-font': (s) => font(s, 'multiChoiceTextFont'),
  '--obj-multi-size': (s) => length(s, 'multiChoiceTextSize', '%'),
  '--obj-addon-text-font': (s) => font(s, 'addonText'),
  '--obj-addon-text-size': (s) => length(s, 'addonTextTextSize', '%'),
  '--obj-addon-text-color': (s) => text(s, 'addonTextColor'),
  '--obj-addon-text-align': (s) => text(s, 'addonTextAlign'),
  '--obj-addon-title-font': (s) => font(s, 'addonTitle'),
  '--obj-addon-title-size': (s) => length(s, 'addonTitleTextSize', '%'),
  '--obj-addon-title-color': (s) => text(s, 'addonTitleColor'),
  '--obj-addon-title-align': (s) => text(s, 'addonTitleAlign'),
  '--obj-score-font': (s) => font(s, 'scoreText'),
  '--obj-score-size': (s) => length(s, 'scoreTextSize', '%'),
  '--obj-score-align': (s) => text(s, 'scoreTextAlign'),
  '--obj-score-color': (s) => text(s, 'scoreTextColor'),
  '--obj-bg-color': (s) =>
    toggled(s, 'objectBgColorIsOn', 'objectBgColor', 'initial'),
  '--obj-bg-image': (s) =>
    gradient(s, 'objectGradientIsOn', 'objectGradient') ??
    backgroundUrl(s, 'objectBackgroundImage') ??
    'none',
  // Legacy drops the background picture of a selected choice
  '--obj-selected-bg-image': (s) =>
    gradient(s, 'objectGradientIsOn', 'objectGradientOnSelect') ??
    gradient(s, 'objectGradientIsOn', 'objectGradient') ??
    'none',
  '--obj-disabled-bg-image': (s) =>
    gradient(s, 'objectGradientIsOn', 'objectGradientOnReq') ??
    gradient(s, 'objectGradientIsOn', 'objectGradient') ??
    backgroundUrl(s, 'objectBackgroundImage') ??
    'none',
  '--obj-margin': (s) => length(s, 'objectMargin', 'px'), // Not used by the CSS
  '--obj-border': (s) => border(s, 'objectBorder'),
  '--obj-border-radius': (s) => borderRadius(s, 'objectBorder'),
  '--obj-filter': (s) => filterValue(dropShadow(s, 'object')),
  '--obj-selected-bg-color': (s) =>
    toggled(s, 'selBgColorIsOn', 'selFilterBgColor', 'initial'),
  '--obj-selected-filter': (s) =>
    filterValue(dropShadow(s, 'object'), filters(s, 'selFilter')),
  '--obj-disabled-bg-color': (s) =>
    toggled(s, 'reqBgColorIsOn', 'reqFilterBgColor', 'initial'),
  '--obj-disabled-filter': (s) =>
    filterValue(dropShadow(s, 'object'), filters(s, 'reqFilter')),
  // Text-heavy views take the grey filter only: blur, opacity or a shadow
  // there would make the text unreadable
  '--obj-details-selected-filter': (s) =>
    filterValue(filters(s, 'selFilter').filter(isGrey)),
  '--obj-details-disabled-filter': (s) =>
    filterValue(filters(s, 'reqFilter').filter(isGrey)),
  '--obj-addon-disabled-bg-color': (s) =>
    toggled(s, 'reqBgColorIsOn', 'reqFilterBgColor', 'initial'),
  '--obj-addon-disabled-filter': (s) => filterValue(filters(s, 'reqFilter')),
};
