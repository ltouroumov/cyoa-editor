import { liveQuery } from 'dexie';

import type { AppDb } from '~/lib/shared/db';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

/**
 * Calls `onChange` with the stored project, now and after every change made in
 * any tab; `null` once it is deleted. Returns the unsubscribe.
 */
export function watchProject(
  db: AppDb,
  projectId: number,
  onChange: (project: EditorProject | null) => void,
): () => void {
  const subscription = liveQuery(() =>
    db.editor_projects.get(projectId),
  ).subscribe({
    next: (project) => onChange(!project || project.deleted ? null : project),
    error: (error) => console.error('Could not follow the project', error),
  });
  return () => subscription.unsubscribe();
}
