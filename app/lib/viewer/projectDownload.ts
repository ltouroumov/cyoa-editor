/** Saving the loaded project as a file. */
import type { ProjectFile } from '~/lib/types/v1';

// Hosted projects are all called project.json, and the library stores a project
// without an id of its own under a random one
const MeaninglessName = /^(project|local-[0-9a-f-]{36})\.json$/;

export function projectDownloadName(file: ProjectFile): string {
  const source = (file.fileName ?? '').split('?')[0].split('/').pop() ?? '';
  if (source.endsWith('.json') && !MeaninglessName.test(source)) return source;

  const title = (file.projectName ?? '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim();
  return `${title || 'project'}.json`;
}

export const serializeProject = (file: ProjectFile): string =>
  JSON.stringify(file.data);
