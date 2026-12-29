import { omit, prop } from 'ramda';

import { ImportError } from '~/lib/import/ImportError';
import { V1ProjectSchema } from '~/lib/import/schema/v1-format';
import {
  V2FileSchema,
  V2ProjectSchema,
  V2SchemaId,
} from '~/lib/import/schema/v2-format';
import { upgradeProject } from '~/lib/import/upgrade';
import { convertLegacyProject } from '~/lib/import/v1';
import type { ImportWarning } from '~/lib/import/warnings';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';

type ImportResult = {
  project: Omit<EditorProject, 'id'>;
  data: Project;
  /** What a V1 project could not carry over as it was. */
  warnings: ImportWarning[];
};

export async function importProject(inputData: any): Promise<ImportResult> {
  if (inputData?.$schema === V2SchemaId) return readV2File(inputData);

  const v1 = V1ProjectSchema.safeParse(inputData);
  if (!v1.success) throw new ImportError('Invalid Schema');

  const name = v1.data.rows[0]?.title || 'Imported Project';
  return { project: newProject(name), ...convertLegacyProject(v1.data) };
}

function readV2File(inputData: any): ImportResult {
  const file = V2FileSchema.safeParse(inputData);
  if (!file.success) throw new ImportError('Invalid Schema');

  const data = upgradeProject(omit(['$schema', '$project'], inputData));
  if (!V2ProjectSchema.safeParse(data).success) {
    throw new ImportError('Invalid Schema');
  }

  const project = {
    ...newProject(file.data.$project.name),
    ...(prop('$project', inputData) as object),
  };
  return { project, data, warnings: [] };
}

function newProject(name: string): Omit<EditorProject, 'id'> {
  return {
    name,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    currentVersion: 1,
  };
}
