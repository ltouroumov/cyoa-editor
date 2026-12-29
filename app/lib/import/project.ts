import { omit } from 'ramda';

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
  if (isV2(inputData)) return readV2File(inputData);

  const v1 = V1ProjectSchema.safeParse(inputData);
  if (!v1.success) throw new ImportError('Invalid Schema');

  const name = v1.data.rows[0]?.title || 'Imported Project';
  return { project: newProject(name), ...convertLegacyProject(v1.data) };
}

/** A project as a file that `importProject` reads back. */
export function toProjectFile(data: Project, name: string): string {
  return JSON.stringify({ $schema: V2SchemaId, $project: { name }, ...data });
}

// Downloads made before files carried a header hold the bare project.
const isV2 = (input: any): boolean =>
  input?.$schema === V2SchemaId || (!!input?.content?.objects && !input.rows);

function readV2File(inputData: any): ImportResult {
  let header: { name: string } = { name: 'Imported Project' };
  if (inputData.$schema !== undefined) {
    const file = V2FileSchema.safeParse(inputData);
    if (!file.success) throw new ImportError('Invalid Schema');
    header = { ...inputData.$project };
  }

  const data = upgradeProject(omit(['$schema', '$project'], inputData));
  if (!V2ProjectSchema.safeParse(data).success) {
    throw new ImportError('Invalid Schema');
  }

  const project = { ...newProject(header.name), ...header };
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
