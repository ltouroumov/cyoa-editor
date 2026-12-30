/** Decides when the open project is saved. */
export type AutoSaveInterval = 'off' | 'auto' | number;

export const AUTO_SAVE_DELAY = 5000;

export type SaveState = {
  isDirty: boolean;
  isSaving: boolean;
  hasFailed: boolean;
};

type SaveRequest = { manual: boolean };

export function createSaveScheduler(options: {
  changeVersion: () => number;
  /** Brings in edits that have not reached the project yet. */
  beforeSave?: () => void;
  save: (request: SaveRequest) => Promise<void>;
  onError: (error: unknown) => void;
  onState: (state: SaveState) => void;
}) {
  let interval: AutoSaveInterval = 'auto';
  let savedVersion = options.changeVersion();
  // When a save was last tried, which spaces out automatic saves.
  let lastAttempt = Date.now();
  let hasFailed = false;

  let delayTimer: ReturnType<typeof setTimeout> | undefined;
  let intervalTimer: ReturnType<typeof setInterval> | undefined;

  let running: Promise<boolean> | undefined;
  // The one save that follows the running one.
  let next: { manual: boolean; asked: boolean; done: Promise<boolean> } | null =
    null;

  const isDirty = () => options.changeVersion() > savedVersion;

  const notify = () =>
    options.onState({
      isDirty: isDirty(),
      isSaving: running !== undefined,
      hasFailed,
    });

  const cancelDelay = () => {
    clearTimeout(delayTimer);
    delayTimer = undefined;
  };

  async function run(manual: boolean, asked: boolean): Promise<boolean> {
    cancelDelay();
    options.beforeSave?.();
    // Read first: what changes during the save is not in it.
    const version = options.changeVersion();
    lastAttempt = Date.now();
    try {
      await options.save({ manual });
      savedVersion = version;
      hasFailed = false;
      return true;
    } catch (error) {
      if (asked || !hasFailed) options.onError(error);
      hasFailed = true;
      return false;
    }
  }

  /** `asked` means someone is waiting, so a failure is always reported. */
  function request(manual: boolean, asked: boolean): Promise<boolean> {
    if (running) {
      if (!next) {
        const queued = { manual, asked, done: Promise.resolve(true) };
        queued.done = running.then(() => {
          next = null;
          return request(queued.manual, queued.asked);
        });
        next = queued;
      } else {
        next.manual ||= manual;
        next.asked ||= asked;
      }
      return next.done;
    }

    running = run(manual, asked).finally(() => {
      running = undefined;
      notify();
    });
    notify();
    return running;
  }

  function schedule() {
    if (interval !== 'auto' || delayTimer !== undefined || !isDirty()) return;

    const wait = Math.max(0, lastAttempt + AUTO_SAVE_DELAY - Date.now());
    delayTimer = setTimeout(() => {
      delayTimer = undefined;
      void request(false, false);
    }, wait);
  }

  return {
    changed() {
      notify();
      schedule();
    },
    setInterval(value: AutoSaveInterval) {
      interval = value;
      cancelDelay();
      clearInterval(intervalTimer);
      intervalTimer = undefined;
      if (typeof value === 'number') {
        intervalTimer = globalThis.setInterval(() => {
          if (isDirty()) void request(false, false);
        }, value);
      }
      schedule();
    },
    save: () => request(true, true),
    async flush(): Promise<boolean> {
      for (;;) {
        // Also after a save, as forms may have taken edits during it.
        options.beforeSave?.();
        if (!running && !isDirty()) return true;
        const saved = running && !isDirty() ? running : request(false, true);
        if (!(await saved)) return false;
      }
    },
    reset() {
      cancelDelay();
      savedVersion = options.changeVersion();
      lastAttempt = Date.now();
      hasFailed = false;
      notify();
    },
    isDirty,
  };
}
