import type { ProjectDetails } from '~/lib/shared/tables/editor_projects';

/** Only the details, trimmed, without empty fields or repeated tags. */
export function cleanDetails(source: ProjectDetails): ProjectDetails {
  const details: ProjectDetails = {
    name: source.name.trim(),
    tags: [
      ...new Set((source.tags ?? []).map((tag) => tag.trim()).filter(Boolean)),
    ],
  };
  for (const key of ['author', 'version', 'description'] as const) {
    const value = source[key]?.trim();
    if (value) details[key] = value;
  }
  return details;
}
