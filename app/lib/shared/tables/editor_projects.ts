import type { Project } from '~/lib/types/v2';

export interface EditorProject {
  id: number;
  name: string;
  tags: string[];
  currentVersion: number;
  currentVersionId?: number;

  createdAt: Date;
  updatedAt: Date;

  deleted?: boolean;
  deletedAt?: Date;
}

export interface EditorProjectVersion {
  id: number;
  projectId: number;

  data: Project;
  createdAt: Date;
  updatedAt?: Date;
  version?: number;
}
