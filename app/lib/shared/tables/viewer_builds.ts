import type { ProjectNote } from '~/lib/types/v1';
import type { Pictures, Selections } from '~/lib/types/viewer/selection';

export type SavedBuildProject = {
  projectId?: string | number;
  name: string;
  hash: string;
};
export type SavedBuildItem = {
  objId: string;
  count: number;
  title: string;
};
export type SavedBuildGroup = {
  rowId: string;
  title: string;
  items: SavedBuildItem[];
};
export type SavedBuildData = {
  id: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  project: SavedBuildProject;
  groups: SavedBuildGroup[];
  selected?: Selections;
  variables?: string[];
  amounts?: Record<string, number>;
  pictures?: Pictures;
  notes?: Record<string, ProjectNote>;
};
