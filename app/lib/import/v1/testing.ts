/** Small V1 projects for the converter tests. */
import { V1ProjectSchema } from '~/lib/import/schema/v1-format';
import type {
  PointType,
  ProjectObj,
  ProjectRow,
  Project as V1Project,
} from '~/lib/types/v1';

// Anything left out is filled in, as when a real save is read.
type Draft = Record<string, unknown>;

export const obj = (id: string, over: Draft = {}): ProjectObj =>
  ({ id, ...over }) as unknown as ProjectObj;

export const row = (
  id: string,
  objects: ProjectObj[] = [],
  over: Draft = {},
): ProjectRow => ({ id, objects, ...over }) as unknown as ProjectRow;

export const pointType = (id: string, over: Draft = {}): PointType =>
  ({ id, ...over }) as unknown as PointType;

export const project = (over: Draft = {}): V1Project =>
  V1ProjectSchema.parse({ rows: [], ...over });
