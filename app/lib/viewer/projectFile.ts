import { bufferToHex, stringToBuffer } from '~/lib/shared/buffer';
import type { Project, ProjectFile } from '~/lib/types/v1';

export async function parseProjectFile(
  contents: string,
  fileName: string,
  projectId?: string,
): Promise<ProjectFile> {
  const hashBytes = await crypto.subtle.digest(
    'SHA-1',
    stringToBuffer(contents),
  );
  const data: Project = JSON.parse(contents);

  return {
    data: data,
    fileName: fileName,
    projectId: projectId ?? data?.$projectId,
    projectName: data.rows[0].title,
    projectHash: bufferToHex(hashBytes),
  };
}
