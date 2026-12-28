import type {
  PointType,
  ProjectObj,
  ProjectRow,
  RowGroup,
} from '~/lib/types/v1';

export type Selections = Record<string, number>;

/** Player pictures: choice id to a link or data URL. */
export type Pictures = Record<string, string>;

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

/** What the buttons have set. `amounts` holds rolled points, keyed by row id. */
export type ButtonState = {
  variables: string[];
  amounts: Record<string, number>;
};

export type BuildState = ButtonState & { selected: Selections };
