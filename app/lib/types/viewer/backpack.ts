import type { ObjAddon, ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { ScoreAcc } from '~/lib/types/viewer/selection';

export type PackRowChoice = {
  row: ProjectRow;
  obj: ProjectObj;
  addons: ObjAddon[];
  count: number;
};
export type PackRow = {
  packRow: ProjectRow;
  choices: PackRowChoice[];
  scores: Record<string, ScoreAcc>;
};
