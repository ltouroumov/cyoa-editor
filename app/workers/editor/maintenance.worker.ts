/** Prunes and compresses project versions off the main thread. */
import type { MaintenanceMessage } from '~/composables/editor/useVersionMaintenance';
import {
  countVersions,
  maintainVersions,
  sweepDeletedProjects,
} from '~/lib/editor/maintenance';
import { createDexie } from '~/lib/shared/db';

const db = createDexie();

// One job at a time; a failure does not stop the ones that follow.
let queue = Promise.resolve();
addEventListener('message', ({ data }: MessageEvent<MaintenanceMessage>) => {
  queue = queue
    .then(() => {
      if ('sweep' in data) return sweepDeletedProjects(db);
      if ('count' in data) return countVersions(db, data.count);
      return maintainVersions(db, data.projectId);
    })
    .catch((error) => console.error('Version maintenance failed', error));
});
