import type { Project } from '~/lib/types/v2';

/** What an author says about a project; kept outside its versions. */
export type ProjectDetails = {
  name: string;
  author?: string;
  version?: string;
  description?: string;
  tags: string[];
};

export interface EditorProject extends ProjectDetails {
  id: number;
  currentVersion: number;
  currentVersionId?: number;

  createdAt: Date;
  updatedAt: Date;

  deleted?: boolean;
  deletedAt?: Date;
}

/** How much a version holds, to tell versions apart. */
export type VersionCounts = { pages: number; choices: number };

export interface EditorProjectVersion {
  id: number;
  projectId: number;

  /** Gzipped JSON, except for the current version. */
  data: Project | Blob;
  createdAt: Date;
  updatedAt?: Date;
  version?: number;
  counts?: VersionCounts;
}
