/** Asks the maintenance worker to prune and compress project versions. */
export type MaintenanceMessage =
  { projectId: number } | { count: number } | { sweep: true };

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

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
function send(message: MaintenanceMessage): void {
  try {
    worker ??= startWorker();
    worker.postMessage(message);
  } catch (error) {
    console.error('Version maintenance could not start', error);
  }
}

export function requestVersionMaintenance(projectId: number): void {
  send({ projectId });
}

/** Counts old versions, without pruning any. */
export function requestVersionCounts(projectId: number): void {
  send({ count: projectId });
}

/** Sweeps deleted projects now and every 5 minutes, until stopped. */
export function startDeletedSweep(): () => void {
  const sweep = () => send({ sweep: true });
  sweep();
  const timer = setInterval(sweep, SWEEP_INTERVAL_MS);
  return () => clearInterval(timer);
}
