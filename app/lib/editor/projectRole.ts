/**
 * Decides which tab writes to a project. The writer holds a Web Lock named
 * after the project; the readers wait in line for it. A reader that wants the
 * role asks the writer over a broadcast channel, then steals the lock.
 */
import { nanoid } from 'nanoid';

export type Role = 'writer' | 'reader';
/**
 * `inherited`: the writer went away. `resumed`: the role came back after
 * `handed-over` or `stepped-down`, and no other tab wrote in between.
 */
export type RoleReason =
  | 'opened'
  | 'inherited'
  | 'taken'
  | 'handed-over'
  | 'resumed'
  | 'forced-out'
  | 'stepped-down';

export type RoleTimings = {
  /** How long the writer has to answer a request. */
  ack: number;
  /** How long the writer then has to save. */
  save: number;
  /** How long the asking tab has to take the lock once it is offered. */
  resume: number;
  /** Time between two counts of the readers. */
  poll: number;
};
export const ROLE_TIMINGS: RoleTimings = {
  ack: 5000,
  save: 60_000,
  resume: 5000,
  poll: 2000,
};

export type RoleHost = {
  /**
   * Loads the latest saved data; awaited before the tab is told it writes.
   * Nothing may be stored once `isCurrent` says the role was lost meanwhile.
   */
  prepareToWrite(isCurrent: () => boolean): Promise<void>;
  /** Stops edits and saves. `false`: not saved, and edits are allowed again. */
  handOver(): Promise<boolean>;
  onRole(role: Role, reason: RoleReason): void;
  /** Writer only: how many tabs are waiting. */
  onReaders(count: number): void;
};

/**
 * `refused`: the writer could not save. `superseded`: another tab got the role
 * first. `failed`: anything else, so no cause can be named.
 */
export type TakeOverResult =
  'done' | 'refused' | 'superseded' | 'failed' | 'no-answer';

export type ProjectSession = {
  /**
   * `force` takes the role from a writer that gave no answer. It fails if
   * another tab has become the writer since then: that one can be asked.
   */
  takeOver(options?: { force: boolean }): Promise<TakeOverResult>;
  /** Gives the lock up and waits in line again. */
  stepDown(): void;
  leave(): void;
};

/** `id` is the takeover's. A tab that slept past `expires` ignores the message. */
type Message =
  | { type: 'request' | 'saved'; id: string; expires: number }
  /** `busy`: another tab is already getting the role. */
  | { type: 'ack' | 'refused' | 'busy' | 'failed'; id: string }
  /** Sent to all by a tab that has become the writer. */
  | { type: 'writing' };

/** One request for the lock. Only the latest one of a tab counts. */
type Claim = {
  how: 'if-free' | 'queue' | 'steal';
  held: boolean;
  abort: AbortController;
  release: () => void;
};

const LOCK_PREFIX = 'cyoa-editor:project:';
const lockName = (projectId: number) => `${LOCK_PREFIX}${projectId}`;
const defaultLocks = (): LockManager | undefined => globalThis.navigator?.locks;

/** The locks this tab holds. */
const ownHolds = new Set<{ projectId: number }>();

/** Returns a function to call once the lock is released. */
function noteHold(projectId: number): () => void {
  const hold = { projectId };
  ownHolds.add(hold);
  return () => ownHolds.delete(hold);
}

const ownProjects = () => [...ownHolds].map(({ projectId }) => projectId);

/** Resolves once the first role has been reported through `onRole`. */
export async function joinProject(
  projectId: number,
  host: RoleHost,
  options: { locks?: LockManager; timings?: RoleTimings } = {},
): Promise<ProjectSession> {
  const { locks = defaultLocks(), timings = ROLE_TIMINGS } = options;
  if (!locks) {
    host.onRole('writer', 'opened');
    return { takeOver: async () => 'done', stepDown() {}, leave() {} };
  }

  const name = lockName(projectId);
  const channel = new BroadcastChannel(name);
  const joined: PromiseWithResolvers<void> = Promise.withResolvers();

  let role: Role | undefined;
  let left = false;
  let claim: Claim | undefined;
  // Ends the wait for a takeover, or for another try. Belongs to the claim.
  let claimTimer: ReturnType<typeof setTimeout> | undefined;
  let pollTimer: ReturnType<typeof setInterval> | undefined;

  // The takeover this tab asked for.
  let asking:
    ({ id: string } & PromiseWithResolvers<TakeOverResult>) | undefined;
  let askTimer: ReturnType<typeof setTimeout> | undefined;
  // The takeover this tab, the writer, is saving for.
  let handingOverTo: string | undefined;
  // Whether another tab became the writer since a request went unanswered.
  let hasNewWriter = false;
  // Whether this tab stepped down and no other one has written since.
  let hasSteppedDown = false;

  const post = (message: Message) => channel.postMessage(message);

  /** An error in the host must not stop a takeover halfway. */
  function tellHost(tell: () => void) {
    try {
      tell();
    } catch (error) {
      console.error('Could not report the role in the project', error);
    }
  }

  function report(newRole: Role, reason: RoleReason) {
    role = newRole;
    clearInterval(pollTimer);
    if (role === 'writer') {
      hasSteppedDown = false;
      pollTimer = setInterval(countReaders, timings.poll);
      void countReaders();
      post({ type: 'writing' });
    }
    tellHost(() => host.onRole(newRole, reason));
    joined.resolve();
  }

  async function countReaders() {
    const { pending = [] } = await locks!
      .query()
      .catch((): LockManagerSnapshot => ({}));
    if (left || role !== 'writer') return;
    const count = pending.filter((lock) => lock.name === name).length;
    tellHost(() => host.onReaders(count));
  }

  /** Gives up the current claim, whether it is held or still waiting. */
  function drop() {
    const old = claim;
    claim = undefined;
    clearTimeout(claimTimer);
    if (handingOverTo) post({ type: 'failed', id: handingOverTo });
    handingOverTo = undefined;
    old?.abort.abort();
    old?.release();
  }

  /** Replaces the current claim. `onAnswer` gets `held: false` if refused. */
  function request(how: Claim['how'], onAnswer: (mine: Claim) => void) {
    drop();
    const { promise: released, resolve: release }: PromiseWithResolvers<void> =
      Promise.withResolvers();
    const mine: Claim = {
      how,
      held: false,
      abort: new AbortController(),
      release,
    };
    claim = mine;
    // The three cannot be combined.
    const lockOptions = {
      'if-free': { ifAvailable: true },
      queue: { signal: mine.abort.signal },
      steal: { steal: true },
    }[how];
    let forget: (() => void) | undefined;
    locks!
      .request(name, lockOptions, (lock) => {
        if (claim !== mine) return;
        mine.held = lock !== null;
        if (mine.held) forget = noteHold(projectId);
        onAnswer(mine);
        return mine.held ? released : undefined;
      })
      .finally(() => forget?.())
      .catch((error: unknown) => {
        if (claim !== mine) return;
        // Not aborted by this tab, so another one stole the lock.
        if (error instanceof DOMException && error.name === 'AbortError')
          return lost(mine);
        if (!role) return joined.reject(error);
        console.error('Could not wait for the project', error);
        retryLater();
      });
  }

  function waitInLine() {
    request('queue', (mine) => {
      // The role comes by itself: the writer's answer no longer matters.
      clearTimeout(askTimer);
      void startWriting(mine, hasSteppedDown ? 'resumed' : 'inherited');
    });
  }

  function retryLater() {
    drop();
    claimTimer = setTimeout(waitInLine, timings.poll);
    finishAsking('failed');
  }

  function steal() {
    clearTimeout(askTimer);
    request('steal', (mine) => void startWriting(mine, 'taken'));
  }

  async function startWriting(mine: Claim, reason: RoleReason) {
    try {
      await host.prepareToWrite(() => claim === mine && mine.held);
    } catch (error) {
      if (claim !== mine) return;
      // Without the latest data this tab must not write. Let another one try.
      console.error('Could not load the project to edit it', error);
      return retryLater();
    }
    if (claim !== mine) return;
    report('writer', reason);
    finishAsking('done');
  }

  function lost(mine: Claim) {
    mine.held = false;
    finishAsking('failed');
    // A tab that handed over, or had not started writing, is a reader already.
    if (role !== 'reader') {
      report('reader', role === 'writer' ? 'forced-out' : 'opened');
    }
    if (claim === mine) waitInLine();
  }

  function finishAsking(result: TakeOverResult) {
    clearTimeout(askTimer);
    if (result === 'no-answer') hasNewWriter = false;
    asking?.resolve(result);
    asking = undefined;
  }

  async function answerRequest(id: string) {
    const mine = claim;
    if (!mine?.held) return;
    if (role !== 'writer' || handingOverTo) return post({ type: 'busy', id });

    handingOverTo = id;
    post({ type: 'ack', id });
    let isSaved = false;
    try {
      isSaved = await host.handOver();
    } catch (error) {
      console.error('Could not hand the project over', error);
    }
    // Left or forced out meanwhile: `drop` has told the asking tab.
    if (claim !== mine) return;
    if (!isSaved) {
      handingOverTo = undefined;
      return post({ type: 'refused', id });
    }

    claimTimer = setTimeout(() => report('writer', 'resumed'), timings.resume);
    const expires = Date.now() + timings.resume;
    report('reader', 'handed-over');
    if (claim !== mine) return;
    handingOverTo = undefined;
    post({ type: 'saved', id, expires });
  }

  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if (left) return;
    const isLate = 'expires' in data && Date.now() >= data.expires;
    if (data.type === 'request') {
      if (!isLate) void answerRequest(data.id);
      return;
    }
    if (data.type === 'writing') {
      hasNewWriter = true;
      hasSteppedDown = false;
    }
    // The role is on its way: what other tabs say no longer matters.
    if (!asking || claim?.held || claim?.how === 'steal') return;
    if (data.type === 'writing') {
      // The tab that was asked is gone. Asking again reaches the new writer.
      return finishAsking('superseded');
    }
    if (data.id !== asking.id) return;
    if (data.type === 'ack') {
      clearTimeout(askTimer);
      askTimer = setTimeout(() => finishAsking('no-answer'), timings.save);
    } else if (data.type === 'saved' && !isLate) {
      steal();
    } else if (data.type === 'refused') {
      finishAsking('refused');
    } else {
      // A late offer counts as a failure: the writer may have resumed editing.
      finishAsking(data.type === 'busy' ? 'superseded' : 'failed');
    }
  };

  function takeOver({ force } = { force: false }): Promise<TakeOverResult> {
    if (role === 'writer' && !left) return Promise.resolve('done');
    // Holding it as a reader: about to write, or just handed over.
    if (left || claim?.held) return Promise.resolve('failed');
    if (asking) return asking.promise;
    if (force && hasNewWriter) return Promise.resolve('superseded');

    asking = { id: nanoid(), ...Promise.withResolvers<TakeOverResult>() };
    const { id, promise } = asking;
    if (force) {
      steal();
    } else {
      askTimer = setTimeout(() => finishAsking('no-answer'), timings.ack);
      post({ type: 'request', id, expires: Date.now() + timings.ack });
    }
    return promise;
  }

  function stepDown() {
    if (left || role !== 'writer') return;
    const mine = claim;
    hasSteppedDown = true;
    report('reader', 'stepped-down');
    if (claim === mine) waitInLine();
  }

  function leave() {
    if (left) return;
    left = true;
    clearInterval(pollTimer);
    finishAsking('failed');
    drop();
    channel.close();
  }

  request('if-free', (mine) => {
    report(mine.held ? 'writer' : 'reader', 'opened');
    if (!mine.held && claim === mine) waitInLine();
  });
  try {
    await joined.promise;
  } catch (error) {
    leave();
    throw error;
  }
  return { takeOver, stepDown, leave };
}

/** The projects some other tab is writing to. */
export async function heldProjects(
  locks = defaultLocks(),
): Promise<Set<number>> {
  // Read on both sides: one of this tab's can come or go during the query.
  const before = ownProjects();
  const { held = [] } = (await locks?.query()) ?? {};
  const own = new Set([...before, ...ownProjects()]);
  return new Set(
    held
      .filter((lock) => lock.name?.startsWith(LOCK_PREFIX))
      .map((lock) => Number(lock.name!.slice(LOCK_PREFIX.length)))
      .filter((projectId) => !own.has(projectId)),
  );
}

/** Runs `work` holding the project's lock. `false`: another tab holds it. */
export async function withProjectLock(
  projectId: number,
  work: () => Promise<unknown>,
  locks = defaultLocks(),
): Promise<boolean> {
  if (!locks) {
    await work();
    return true;
  }
  let forget: (() => void) | undefined;
  return locks
    .request(lockName(projectId), { ifAvailable: true }, async (lock) => {
      if (!lock) return false;
      forget = noteHold(projectId);
      await work();
      return true;
    })
    .finally(() => forget?.());
}

/**
 * `withProjectLock`, telling what became of `work`. `held`: not run, another
 * tab holds the project. `interrupted`: it succeeded, but another tab took the
 * lock while it ran.
 */
export async function runUnlessHeld(
  projectId: number,
  work: () => Promise<unknown>,
  locks = defaultLocks(),
): Promise<'done' | 'held' | 'interrupted'> {
  let running: Promise<unknown> | undefined;
  try {
    const ran = await withProjectLock(
      projectId,
      () => (running = work()),
      locks,
    );
    return ran ? 'done' : 'held';
  } catch (error) {
    if (!running) throw error;
    // The lock can be gone before `work` ends. Its own failure is thrown here.
    await running;
    return 'interrupted';
  }
}
