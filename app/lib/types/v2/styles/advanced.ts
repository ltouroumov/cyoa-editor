import type { StyleTarget, StyleType } from '~/lib/types/v2/styles/base';
import type { BaseStyle } from '~/lib/types/v2/styles/index';

export type ComponentStyle = string[] | { add?: string[]; remove?: string[] };

/**
 * Advanced project style framework
 * Allows the user to specify the Tailwind classes for each component
 */
export interface AdvancedStyle extends BaseStyle {
  type: StyleType.advanced;
}

export interface AdvancedPageStyle extends AdvancedStyle {
  target: StyleTarget.page;

  header?: {
    container?: ComponentStyle;
  };

  contents?: ComponentStyle;
}

export interface AdvancedRowStyle extends AdvancedStyle {
  target: StyleTarget.row;

  header?: {
    container?: ComponentStyle;
    image?: ComponentStyle;
    title?: ComponentStyle;
    text?: ComponentStyle;
  };

  contents?: ComponentStyle;
}

export interface AdvancedChoiceStyle extends AdvancedStyle {
  target: StyleTarget.choice;

  header?: {
    container?: ComponentStyle;
    image?: ComponentStyle;
    title?: ComponentStyle;
    text?: ComponentStyle;
  };

  contents?: ComponentStyle;
}

export interface AdvancedElementStyle extends AdvancedStyle {
  target:
    | StyleTarget.addon
    | StyleTarget.button
    | StyleTarget.score
    | StyleTarget.scoreBar;

  contents?: ComponentStyle;
}

export type AnyAdvancedStyle =
  | AdvancedPageStyle
  | AdvancedRowStyle
  | AdvancedChoiceStyle
  | AdvancedElementStyle;
