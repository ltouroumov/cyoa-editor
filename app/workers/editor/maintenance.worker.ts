/** Prunes and compresses project versions off the main thread. */
import { maintainVersions } from '~/lib/editor/maintenance';
import { createDexie } from '~/lib/shared/db';

const db = createDexie();

// One project at a time; a failure does not stop the ones that follow.
let queue = Promise.resolve();
addEventListener('message', (event: MessageEvent<{ projectId: number }>) => {
  const { projectId } = event.data;
  queue = queue
    .then(() => maintainVersions(db, projectId))
    .catch((error) => console.error('Version maintenance failed', error));
});
