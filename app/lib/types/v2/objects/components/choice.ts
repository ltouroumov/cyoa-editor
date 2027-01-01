import type { ConditionTerm } from '~/lib/types/v2/condition';
import type {
  ConditionMode,
  ObjectCondition,
} from '~/lib/types/v2/objects/components/condition';
import type { ObjectScore } from '~/lib/types/v2/score';

export enum ComponentType {
  Visibility = 'visibility',
  Scores = 'price',
  Requirements = 'requirements',
  MultiSelect = 'multi-select',
  DisplayOnly = 'display-only',
  ImageUpload = 'image-upload',
  DrawWeight = 'draw-weight',
  Groups = 'groups',
  Grants = 'grants',
  Granted = 'granted',
  Excludes = 'excludes',
  AdjustLimit = 'adjust-limit',
  MultiplyScore = 'multiply-score',
  BackpackView = 'backpack-view',
  Draw = 'draw',
  RollScore = 'roll-score',
  Toggle = 'toggle',
  Reset = 'reset',
  SelectionMode = 'selection-mode',
}

/** What a button can do. It has exactly one of these. */
export const BUTTON_ACTIONS: readonly ComponentType[] = [
  ComponentType.Draw,
  ComponentType.RollScore,
  ComponentType.Toggle,
  ComponentType.Reset,
];

export interface BaseComponent<T extends ComponentType> {
  type: T;
}

export interface VisibilityComponent extends BaseComponent<ComponentType.Visibility> {
  condition: ConditionTerm;
}

export interface RequirementsComponent extends BaseComponent<ComponentType.Requirements> {
  requirements: ObjectCondition[];
  mode: ConditionMode;
}

/** `auto`: active whenever its requirements are met. */
export type SelectionMode = 'auto' | 'manual';

/** Of an addon. Absent: `auto`. */
export interface SelectionModeComponent extends BaseComponent<ComponentType.SelectionMode> {
  mode: SelectionMode;
}

export interface MultiSelectComponent extends BaseComponent<ComponentType.MultiSelect> {
  minAmount?: number;
  /** Absent: no limit. */
  maxAmount?: number;
  /** Picks are added to this score, and the limits apply to its total. */
  counterScoreId?: string;
}

export interface ScoresComponent extends BaseComponent<ComponentType.Scores> {
  scores: ObjectScore[];
}

/** The player cannot pick the choice, but it can be granted. */
export type DisplayOnlyComponent = BaseComponent<ComponentType.DisplayOnly>;

/** The player attaches a picture. */
export type ImageUploadComponent = BaseComponent<ComponentType.ImageUpload>;

export interface DrawWeightComponent extends BaseComponent<ComponentType.DrawWeight> {
  weight: number;
}

/** On a row, covers all its choices. */
export interface GroupsComponent extends BaseComponent<ComponentType.Groups> {
  groupIds: string[];
}

/** The target choices count as active while this one is. */
export interface GrantsComponent extends BaseComponent<ComponentType.Grants> {
  targets: string[];
}

export interface GrantedComponent extends BaseComponent<ComponentType.Granted> {
  when: ConditionTerm;
}

/** Choices, rows or groups that cannot be active alongside this choice. */
export interface ExcludesComponent extends BaseComponent<ComponentType.Excludes> {
  targets: string[];
}

export interface AdjustLimitComponent extends BaseComponent<ComponentType.AdjustLimit> {
  limits: { rowId: string; add: number }[];
}

export type ScoreFactor = {
  scoreId: string;
  op: 'multiply' | 'divide';
  by: number | { score: string };
};

export interface MultiplyScoreComponent extends BaseComponent<ComponentType.MultiplyScore> {
  factors: ScoreFactor[];
}

/** Lists active choices by reference. With no filter, all of them. */
export interface BackpackViewComponent extends BaseComponent<ComponentType.BackpackView> {
  groupIds?: string[];
  ungrouped?: boolean;
  showRowTitles?: boolean;
  showScores?: boolean;
  hideWhenEmpty?: boolean;
}

export interface DrawComponent extends BaseComponent<ComponentType.Draw> {
  count: number;
  weighted?: boolean;
  /** Absent: the button's own row. */
  rows?: string[];
}

export interface RollScoreComponent extends BaseComponent<ComponentType.RollScore> {
  scoreId: string;
  min: number;
  max: number;
}

export interface ToggleComponent extends BaseComponent<ComponentType.Toggle> {
  variableId: string;
}

export type ResetComponent = BaseComponent<ComponentType.Reset>;

export type ComponentMap = Partial<{
  [ComponentType.Scores]: ScoresComponent;
  [ComponentType.Visibility]: VisibilityComponent;
  [ComponentType.Requirements]: RequirementsComponent;
  [ComponentType.MultiSelect]: MultiSelectComponent;
  [ComponentType.DisplayOnly]: DisplayOnlyComponent;
  [ComponentType.ImageUpload]: ImageUploadComponent;
  [ComponentType.DrawWeight]: DrawWeightComponent;
  [ComponentType.Groups]: GroupsComponent;
  [ComponentType.Grants]: GrantsComponent;
  [ComponentType.Granted]: GrantedComponent;
  [ComponentType.Excludes]: ExcludesComponent;
  [ComponentType.AdjustLimit]: AdjustLimitComponent;
  [ComponentType.MultiplyScore]: MultiplyScoreComponent;
  [ComponentType.BackpackView]: BackpackViewComponent;
  [ComponentType.Draw]: DrawComponent;
  [ComponentType.RollScore]: RollScoreComponent;
  [ComponentType.Toggle]: ToggleComponent;
  [ComponentType.Reset]: ResetComponent;
  [ComponentType.SelectionMode]: SelectionModeComponent;
}>;
