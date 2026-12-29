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

// Activation normally takes well under a second
const ACTIVATION_TIMEOUT_MS = 10_000;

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
      if (worker.state === 'redundant') lossAccepted = false;
    });
    await env.skipWaiting();
    // skipWaiting only sends a message: if nothing comes of it, the player
    // keeps playing and must be warned again.
    setTimeout(() => (lossAccepted = false), ACTIVATION_TIMEOUT_MS);
  } catch (error) {
    lossAccepted = false;
    throw error;
  }
}
