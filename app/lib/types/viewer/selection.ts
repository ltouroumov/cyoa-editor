import type {
  PointType,
  ProjectObj,
  ProjectRow,
  RowGroup,
} from '~/lib/types/v1';

export type Selections = Record<string, number>;

export type IndexMapT = Record<
  string,
  { index: number; objects: Record<string, number> }
>;

export type ScoreAcc = { cost: number; gain: number };

/** What the selection and point rules need to know about a project. */
export type ProjectLookup = {
  rows: ProjectRow[];
  groups: RowGroup[];
  pointTypes: PointType[];
  getObject: (id: string) => ProjectObj;
  getRow: (id: string) => ProjectRow;
  getObjectRow: (id: string) => string;
  getPointType: (id: string) => PointType;
};
