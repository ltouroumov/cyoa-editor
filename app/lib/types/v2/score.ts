import type { ConditionTerm } from '~/lib/types/v2/condition';
import type { Switch } from '~/lib/types/v2/switch';

export enum ScoreType {
  Gain = 'gain',
  Cost = 'cost',
  Set = 'set',
}

/** What a choice does to one score. */
export interface ScoreLine {
  scoreId: string;
  type: ScoreType;
  value: number;
  beforeText?: string;
  afterText?: string;
}

export interface ObjectScore {
  id: string;
  /** `null` means no score. */
  line: Switch<ScoreLine | null>;
  hidden?: boolean;
}

export type ScoreIcon = {
  imageId: string;
  width?: string;
  height?: string;
  placement: 'start' | 'end' | 'beforeValue' | 'afterValue';
};

export interface ProjectScore {
  id: string;

  // Score name (i.e. Shard Points)
  title: string;
  // Score unit (i.e. SP)
  unit: string;
  beforeText?: string;

  // A case here may not compare scores: totals would be circular.
  defaultValue: Switch<number>;
  /** Picks that would take the total below this are refused. */
  minValue?: number;
  /** How values are signed when shown. Absent: magnitude only. */
  sign?: 'natural' | 'inverted';
  styles?: string[];
  icon?: ScoreIcon;

  activeWhen?: ConditionTerm;
}
