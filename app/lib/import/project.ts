import { omit } from 'ramda';
import type { z } from 'zod';

import { assertSupportedVersion } from '~/lib/import/formatVersion';
import { ImportError } from '~/lib/import/ImportError';
import { V1ProjectSchema } from '~/lib/import/schema/v1-format';
import {
  V2FileSchema,
  V2ProjectSchema,
  V2SchemaId,
} from '~/lib/import/schema/v2-format';
import { convertLegacyProject } from '~/lib/import/v1';
import type { ImportWarning } from '~/lib/import/warnings';
import { cleanDetails } from '~/lib/shared/projectDetails';
import type { ProjectDetails } from '~/lib/shared/tables/editor_projects';
import type { Project } from '~/lib/types/v2';

/** Which revision of which project a file holds. */
export type FileStamp = { uuid?: string; revision?: number; savedAt?: Date };

export type ImportResult = {
  details: ProjectDetails;
  /** `false`: the file says nothing about itself; `details` is a fallback. */
  hasHeader: boolean;
  stamp: FileStamp;
  data: Project;
  /** What a V1 project could not carry over as it was. */
  warnings: ImportWarning[];
};

export async function importProject(inputData: any): Promise<ImportResult> {
  if (isV2(inputData)) return readV2File(inputData);

  const v1 = V1ProjectSchema.safeParse(inputData);
  if (!v1.success) throw new ImportError('Invalid Schema');

  const name = v1.data.rows[0]?.title || 'Imported Project';
  return {
    details: cleanDetails({ name, tags: [] }),
    hasHeader: false,
    stamp: {},
    ...convertLegacyProject(v1.data),
  };
}

/** A project as a file that `importProject` reads back. */
export function toProjectFile(
  data: Project,
  details: ProjectDetails,
  { uuid, revision, savedAt }: FileStamp = {},
): string {
  const { tags, ...header } = cleanDetails(details);
  const $project = {
    ...header,
    ...(tags.length ? { tags } : {}),
    id: uuid,
    revision,
    savedAt: savedAt?.toISOString(),
  };
  return JSON.stringify({ $schema: V2SchemaId, $project, ...data });
}

// Downloads made before files carried a header hold the bare project.
const isV2 = (input: any): boolean =>
  input?.$schema === V2SchemaId || (!!input?.content?.objects && !input.rows);

function readV2File(inputData: any): ImportResult {
  const hasHeader = inputData.$schema !== undefined;
  let header: z.infer<typeof V2FileSchema>['$project'] = {
    name: 'Imported Project',
  };
  if (hasHeader) {
    const file = V2FileSchema.safeParse(inputData);
    if (!file.success) throw new ImportError('Invalid Schema');
    // The parsed header: unknown keys are dropped.
    header = file.data.$project;
  }

  const content: unknown = omit(['$schema', '$project'], inputData);
  assertSupportedVersion(content);
  const data = content as Project;
  if (!V2ProjectSchema.safeParse(data).success) {
    throw new ImportError('Invalid Schema');
  }

  const { id, revision, savedAt } = header;
  return {
    details: cleanDetails({ ...header, tags: header.tags ?? [] }),
    hasHeader,
    stamp: {
      uuid: id,
      revision,
      savedAt: savedAt ? new Date(savedAt) : undefined,
    },
    data,
    warnings: [],
  };
}
