/** Applying a new version of the app while a player has the viewer open. */

export interface WaitingWorker {
  readonly state: string;
  addEventListener(type: 'statechange', listener: () => void): void;
}

export interface UpdateEnv {
  getWaitingWorker(): Promise<WaitingWorker | null | undefined>;
  skipWaiting(): Promise<void>;
  reload(): void;
}

// Set once the player has agreed to lose their choices, so that the browser
// does not ask them a second time during the reload.
let lossAccepted = false;

export function shouldWarnOnUnload(buildModified: boolean): boolean {
  return buildModified && !lossAccepted;
}

export async function applyUpdate(
  env: UpdateEnv,
  { discardUnsaved }: { discardUnsaved: boolean },
): Promise<void> {
  lossAccepted = discardUnsaved;
  try {
    const worker = await env.getWaitingWorker();
    // Another tab already applied the update
    if (!worker) {
      env.reload();
      return;
    }
    // The PWA library does not reload a tab that had no service worker when it
    // registered (first visit, hard refresh), so the reload is done here.
    worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') env.reload();
    });
    await env.skipWaiting();
  } catch (error) {
    lossAccepted = false;
    throw error;
  }
}
