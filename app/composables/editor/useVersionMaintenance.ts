/** Asks the maintenance worker to prune and compress a project's versions. */
let worker: Worker | undefined;

function startWorker(): Worker {
  const started = new Worker(
    new URL('../../workers/editor/maintenance.worker.ts', import.meta.url),
    { type: 'module' },
  );
  started.addEventListener('error', (event) => {
    console.error('The maintenance worker failed', event);
  });
  return started;
}

/** Returns at once; a failure never reaches the caller. */
export function requestVersionMaintenance(projectId: number): void {
  try {
    worker ??= startWorker();
    worker.postMessage({ projectId });
  } catch (error) {
    console.error('Version maintenance could not start', error);
  }
}
