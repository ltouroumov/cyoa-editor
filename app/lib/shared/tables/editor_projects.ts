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
  /** Which project this is, also in exported files and on other computers. */
  uuid: string;
  /** The revision of the current entry. */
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
  /** Counts writes, to detect a stale save. Not the revision. */
  version?: number;
  /** The project details at this revision; old entries have none. */
  details?: ProjectDetails;
  revision?: number;
  /** When the content was saved; older than the write for an imported file. */
  savedAt?: Date;
  /** A file holds this revision, so it is never updated in place. */
  sealed?: boolean;
  counts?: VersionCounts;
}
