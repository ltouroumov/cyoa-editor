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
      // A reset during the save already counts later changes as saved.
      savedVersion = Math.max(savedVersion, version);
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
    // Also when the running save has just ended and the queued one starts next.
    if (next) {
      next.manual ||= manual;
      next.asked ||= asked;
      return next.done;
    }
    if (running) {
      const queued = { manual, asked, done: Promise.resolve(true) };
      queued.done = running.then(() => {
        next = null;
        return request(queued.manual, queued.asked);
      });
      next = queued;
      return queued.done;
    }

    running = run(manual, asked).finally(() => {
      running = undefined;
      notify();
    });
    notify();
    return running;
  }

  /** Saves until nothing is unsaved, running or queued. `false`: it failed. */
  async function flush(): Promise<boolean> {
    for (;;) {
      // Also after a save, as forms may have taken edits during it.
      options.beforeSave?.();
      const saving = isDirty() ? request(false, true) : (next?.done ?? running);
      if (!saving) return true;
      if (!(await saving)) return false;
    }
  }

  /**
   * Saves, then runs `work`, which replaces what is open. Saves asked for in
   * the meantime wait for it. `false`: not saved, and `work` not run.
   * `keepsContent`: what is open stays, so edits made meanwhile are unsaved.
   */
  async function replace(
    work: () => Promise<void>,
    { keepsContent = false } = {},
  ): Promise<boolean> {
    // A queued save can start between `flush` returning and this resuming.
    // Nothing may be awaited from the check until `running` is taken.
    do {
      if (!(await flush())) return false;
    } while (running || next);

    let failure: { error: unknown } | undefined;
    // `flush` has just saved everything up to here.
    const before = options.changeVersion();
    // Never rejects: a queued save follows it with `then`.
    running = work()
      .then(
        () => {
          // What was open is gone, and so are its changes.
          savedVersion = keepsContent
            ? Math.max(savedVersion, before)
            : options.changeVersion();
          hasFailed = false;
          return true;
        },
        (error: unknown) => {
          failure = { error };
          return false;
        },
      )
      .finally(() => {
        running = undefined;
        notify();
      });
    cancelDelay();
    notify();

    const done = await running;
    if (keepsContent) schedule();
    if (failure) throw failure.error;
    return done;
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
    flush,
    replace,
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
