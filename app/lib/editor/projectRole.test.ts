import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  type ProjectSession,
  type Role,
  type RoleReason,
  heldProjects,
  joinProject,
  runUnlessHeld,
  withProjectLock,
} from '~/lib/editor/projectRole';

const timings = { ack: 100, save: 300, resume: 100, poll: 20 };
let nextId = 0;
const sessions: ProjectSession[] = [];
afterEach(() => sessions.splice(0).forEach((session) => session.leave()));

async function tab(projectId: number, handOver = async () => true) {
  const state = {
    role: undefined as Role | undefined,
    reason: undefined as RoleReason | undefined,
    readers: 0,
    prepared: 0,
  };
  const session = await joinProject(
    projectId,
    {
      prepareToWrite: async () => {
        state.prepared++;
      },
      handOver,
      onRole: (role, reason) => Object.assign(state, { role, reason }),
      onReaders: (count) => {
        state.readers = count;
      },
    },
    { timings },
  );
  sessions.push(session);
  return { state, session };
}
const until = (check: () => void) => vi.waitFor(check, { timeout: 1000 });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('project roles', () => {
  it('makes the first tab the writer and counts the readers', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    expect([a.state.role, b.state.role]).toEqual(['writer', 'reader']);
    await until(() => expect(a.state.readers).toBe(1));
    // Its own project is not one that another tab edits.
    expect(await heldProjects()).not.toContain(id);
  });

  it('lists the projects another tab holds, not its own', async () => {
    const [own, foreign] = [++nextId, ++nextId];
    await tab(own);
    let release!: () => void;
    await new Promise<void>((held) => {
      void navigator.locks.request(`cyoa-editor:project:${foreign}`, () => {
        held();
        return new Promise<void>((resolve) => (release = resolve));
      });
    });
    let during: Set<number> | undefined;
    const action = ++nextId;
    await withProjectLock(action, async () => (during = await heldProjects()));
    expect(during).toContain(foreign);
    expect(during).not.toContain(own);
    expect(during).not.toContain(action);
    release();
  });

  it('gives a reader the role when the writer leaves, with fresh data', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    a.session.leave();
    await until(() => expect(b.state.role).toBe('writer'));
    expect(b.state).toMatchObject({ reason: 'inherited', prepared: 1 });
    // The reloaded writer comes back behind it.
    expect((await tab(id)).state.role).toBe('reader');
  });

  it('gives the role to the asking tab, not the longest waiting one', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    const c = await tab(id);
    expect(await c.session.takeOver()).toBe('done');
    expect(c.state).toMatchObject({
      role: 'writer',
      reason: 'taken',
      prepared: 1,
    });
    await until(() => expect(a.state.reason).toBe('handed-over'));
    expect(b.state.role).toBe('reader');
  });

  it('leaves the writer in place when it cannot save', async () => {
    const id = ++nextId;
    const a = await tab(id, async () => false);
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('refused');
    expect([a.state.role, b.state.role]).toEqual(['writer', 'reader']);
  });

  it('can force a writer that does not answer', async () => {
    const id = ++nextId;
    let release!: () => void;
    // Holds the lock without listening, as a frozen tab does.
    void navigator.locks
      .request(
        `cyoa-editor:project:${id}`,
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      )
      .catch(() => {});
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('no-answer');
    expect(b.state.role).toBe('reader');
    expect(await b.session.takeOver({ force: true })).toBe('done');
    expect(b.state.role).toBe('writer');
    release();
  });

  it('tells a forced writer that it was forced out', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    await b.session.takeOver({ force: true });
    await until(() =>
      expect(a.state).toMatchObject({ role: 'reader', reason: 'forced-out' }),
    );
  });

  it('lets one of two askers through without forcing', async () => {
    const id = ++nextId;
    await tab(id, async () => {
      await pause(50);
      return true;
    });
    const b = await tab(id);
    const c = await tab(id);
    const results = await Promise.all([
      b.session.takeOver(),
      c.session.takeOver(),
    ]);
    expect(results.sort()).toEqual(['done', 'superseded']);
  });

  it('resumes writing when the asker goes away mid-handover', async () => {
    const id = ++nextId;
    const a = await tab(id, async () => {
      await pause(50);
      return true;
    });
    const b = await tab(id);
    const asking = b.session.takeOver();
    await pause(10);
    b.session.leave();
    expect(await asking).toBe('failed');
    await until(() =>
      expect(a.state).toMatchObject({ role: 'writer', reason: 'resumed' }),
    );
  });

  it('never makes a tab that has left the writer', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    b.session.leave();
    a.session.leave();
    await pause(50);
    expect(b.state).toMatchObject({ role: 'reader', prepared: 0 });
    const { held = [] } = await navigator.locks.query();
    expect(held.map(({ name }) => name)).not.toContain(
      `cyoa-editor:project:${id}`,
    );
  });

  it('runs an action only on a project nobody holds', async () => {
    const id = ++nextId;
    const work = vi.fn(async () => {});
    expect(await withProjectLock(id, work)).toBe(true);
    await tab(id);
    expect(await withProjectLock(id, work)).toBe(false);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('tells how a library action went', async () => {
    const id = ++nextId;
    const work = vi.fn(async () => {});
    expect(await runUnlessHeld(id, work)).toBe('done');
    await expect(
      runUnlessHeld(id, async () => {
        throw new Error('broken');
      }),
    ).rejects.toThrow('broken');
    await tab(id);
    expect(await runUnlessHeld(id, work)).toBe('held');
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('finishes an action whose lock is taken away, and says so', async () => {
    for (const fails of [false, true]) {
      const id = ++nextId;
      let finish!: () => void;
      let isFinished = false;
      const running = runUnlessHeld(id, async () => {
        await new Promise<void>((resolve) => (finish = resolve));
        if (fails) throw new Error('broken');
        isFinished = true;
      });
      await until(() => expect(finish).toBeDefined());
      const b = await tab(id);
      await b.session.takeOver({ force: true });
      finish();
      if (fails) await expect(running).rejects.toThrow('broken');
      else expect(await running).toBe('interrupted');
      expect(isFinished).toBe(!fails);
    }
  });

  it('waits in line behind the others after stepping down', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    a.session.stepDown();
    expect(a.state).toMatchObject({ role: 'reader', reason: 'stepped-down' });
    await until(() => expect(b.state.role).toBe('writer'));
    b.session.leave();
    await until(() =>
      expect(a.state).toMatchObject({ role: 'writer', reason: 'inherited' }),
    );
  });

  it('resumes after stepping down when no other tab wrote', async () => {
    const id = ++nextId;
    const a = await tab(id);
    a.session.stepDown();
    await until(() =>
      expect(a.state).toMatchObject({
        role: 'writer',
        reason: 'resumed',
        prepared: 1,
      }),
    );
  });

  it('tells the asking tab when the writer leaves mid-handover', async () => {
    const id = ++nextId;
    const a = await tab(id, () => new Promise(() => {}));
    const b = await tab(id);
    const c = await tab(id);
    const asking = c.session.takeOver();
    await pause(10);
    a.session.leave();
    expect(await asking).toBe('failed');
    await until(() => expect(b.state.role).toBe('writer'));
    expect(a.state).toMatchObject({ role: 'writer', reason: 'opened' });
  });

  it('does not hand over a role it lost while saving', async () => {
    const id = ++nextId;
    const a = await tab(id, async () => {
      await pause(50);
      return true;
    });
    const b = await tab(id);
    const c = await tab(id);
    const asking = b.session.takeOver();
    await pause(10);
    expect(await c.session.takeOver({ force: true })).toBe('done');
    expect(await asking).toBe('superseded');
    await pause(80);
    expect(a.state).toMatchObject({ role: 'reader', reason: 'forced-out' });
    expect(c.state).toMatchObject({ role: 'writer', reason: 'taken' });
  });

  it('stays in place when saving throws', async () => {
    const id = ++nextId;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = await tab(id, async () => {
      throw new Error('full');
    });
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('refused');
    expect(a.state).toMatchObject({ role: 'writer', reason: 'opened' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  describe('while loading the data to write', () => {
    async function slowTab(projectId: number) {
      const roles: string[] = [];
      const loads: PromiseWithResolvers<void>[] = [];
      const checks: (() => boolean)[] = [];
      const session = await joinProject(
        projectId,
        {
          prepareToWrite: (isCurrent) => {
            checks.push(isCurrent);
            loads.push(Promise.withResolvers());
            return loads.at(-1)!.promise;
          },
          handOver: async () => true,
          onRole: (role, reason) => {
            roles.push(`${role} ${reason}`);
          },
          onReaders: () => {},
        },
        { timings },
      );
      sessions.push(session);
      return { session, roles, loads, checks };
    }

    it('gives up the role when it leaves', async () => {
      const id = ++nextId;
      await tab(id);
      const b = await slowTab(id);
      const asking = b.session.takeOver({ force: true });
      await until(() => expect(b.loads).toHaveLength(1));
      b.session.leave();
      expect(await asking).toBe('failed');
      b.loads[0]!.resolve();
      await pause(20);
      expect(b.roles).toEqual(['reader opened']);
    });

    it('does not write when the role is taken away', async () => {
      const id = ++nextId;
      await tab(id);
      const b = await slowTab(id);
      const c = await tab(id);
      const asking = b.session.takeOver({ force: true });
      await until(() => expect(b.loads).toHaveLength(1));
      expect(b.checks[0]!()).toBe(true);
      expect(await c.session.takeOver({ force: true })).toBe('done');
      expect(await asking).toBe('failed');
      expect(b.checks[0]!()).toBe(false);
      b.loads[0]!.resolve();
      await pause(20);
      expect(b.roles).toEqual(['reader opened']);
      expect(c.state.role).toBe('writer');
    });

    it('lets another tab write when loading fails, and tries again', async () => {
      const id = ++nextId;
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      const a = await tab(id);
      const b = await slowTab(id);
      const asking = b.session.takeOver();
      await until(() => expect(b.loads).toHaveLength(1));
      b.loads[0]!.reject(new Error('gone'));
      expect(await asking).toBe('failed');
      await until(() =>
        expect(a.state).toMatchObject({ role: 'writer', reason: 'inherited' }),
      );
      await pause(40);
      a.session.leave();
      await until(() => expect(b.loads).toHaveLength(2));
      b.loads[1]!.resolve();
      await until(() =>
        expect(b.roles).toEqual(['reader opened', 'writer inherited']),
      );
      expect(log).toHaveBeenCalledOnce();
      log.mockRestore();
    });
  });

  it('ignores an offer it reads too late', async () => {
    const id = ++nextId;
    let release!: () => void;
    void navigator.locks.request(
      `cyoa-editor:project:${id}`,
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const writer = new BroadcastChannel(`cyoa-editor:project:${id}`);
    writer.onmessage = ({ data }: MessageEvent<{ id: string }>) =>
      writer.postMessage({
        type: 'saved',
        id: data.id,
        expires: Date.now() - 1,
      });
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('failed');
    expect(b.state.role).toBe('reader');
    writer.close();
    b.session.leave();
    release();
  });

  // A writer that can vanish without a word, as a closed or crashed tab does.
  async function silentWriter(projectId: number, answers: object[]) {
    const name = `cyoa-editor:project:${projectId}`;
    const channel = new BroadcastChannel(name);
    channel.onmessage = ({
      data,
    }: MessageEvent<{ type: string; id: string }>) => {
      if (data.type !== 'request') return;
      for (const answer of answers)
        channel.postMessage({ id: data.id, ...answer });
    };
    let release!: () => void;
    await new Promise<void>((held) => {
      void navigator.locks
        .request(name, () => {
          held();
          return new Promise<void>((resolve) => {
            release = resolve;
          });
        })
        .catch(() => {});
    });
    return {
      close: () => {
        channel.close();
        release();
      },
    };
  }

  it.each([
    ['before answering', []],
    ['while saving', [{ type: 'ack' }]],
  ])(
    'does not offer to force the tab that inherits from a writer closed %s',
    async (_when, answers) => {
      const id = ++nextId;
      const a = await silentWriter(id, answers);
      const b = await tab(id);
      const c = await tab(id);
      const asking = c.session.takeOver();
      await pause(20);
      a.close();
      expect(await asking).toBe('superseded');
      expect(b.state).toMatchObject({ role: 'writer', reason: 'inherited' });
      expect(await c.session.takeOver()).toBe('done');
      expect(b.state.reason).toBe('handed-over');
    },
  );

  it('does not force out a writer that is new since nobody answered', async () => {
    const id = ++nextId;
    const a = await silentWriter(id, []);
    const b = await tab(id);
    const c = await tab(id);
    expect(await c.session.takeOver()).toBe('no-answer');
    a.close();
    await until(() => expect(b.state.role).toBe('writer'));
    await pause(10);
    expect(await c.session.takeOver({ force: true })).toBe('superseded');
    expect(b.state).toMatchObject({ role: 'writer', reason: 'inherited' });
    expect(c.state.role).toBe('reader');
    expect(await c.session.takeOver()).toBe('done');
  });

  it('can force again once the new writer does not answer either', async () => {
    const id = ++nextId;
    const a = await silentWriter(id, []);
    const c = await tab(id);
    expect(await c.session.takeOver()).toBe('no-answer');
    const other = new BroadcastChannel(`cyoa-editor:project:${id}`);
    other.postMessage({ type: 'writing' });
    await pause(10);
    expect(await c.session.takeOver({ force: true })).toBe('superseded');
    expect(await c.session.takeOver()).toBe('no-answer');
    expect(await c.session.takeOver({ force: true })).toBe('done');
    other.close();
    a.close();
  });

  it('keeps taking over when another tab said it writes just before', async () => {
    const id = ++nextId;
    const a = await silentWriter(id, [
      { type: 'saved', expires: Date.now() + 10_000 },
      { type: 'writing' },
    ]);
    // Slow to steal, so that `writing` arrives first.
    const locks = {
      query: () => navigator.locks.query(),
      request: async (
        name: string,
        options: LockOptions,
        run: LockGrantedCallback<unknown>,
      ) => {
        if (options.steal) await pause(20);
        return navigator.locks.request(name, options, run);
      },
    } as LockManager;
    const onRole = vi.fn();
    const session = await joinProject(
      id,
      {
        prepareToWrite: async () => {},
        handOver: async () => true,
        onRole,
        onReaders: () => {},
      },
      { locks, timings },
    );
    sessions.push(session);
    expect(await session.takeOver()).toBe('done');
    expect(onRole).toHaveBeenLastCalledWith('writer', 'taken');
    a.close();
  });

  it('gets back in line when waiting for the lock fails', async () => {
    const id = ++nextId;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = await tab(id);
    let failures = 0;
    const locks = {
      query: () => navigator.locks.query(),
      request: (
        name: string,
        options: LockOptions,
        run: LockGrantedCallback<unknown>,
      ) =>
        options.signal && failures++ === 0
          ? Promise.reject(new Error('broken'))
          : navigator.locks.request(name, options, run),
    } as LockManager;
    const roles: string[] = [];
    sessions.push(
      await joinProject(
        id,
        {
          prepareToWrite: async () => {},
          handOver: async () => true,
          onRole: (role, reason) => {
            roles.push(`${role} ${reason}`);
          },
          onReaders: () => {},
        },
        { locks, timings },
      ),
    );
    await until(() => expect(a.state.readers).toBe(1));
    a.session.leave();
    await until(() =>
      expect(roles).toEqual(['reader opened', 'writer inherited']),
    );
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('carries on when the host throws on a report', async () => {
    const id = ++nextId;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const throwing = async () => {
      const session = await joinProject(
        id,
        {
          prepareToWrite: async () => {},
          handOver: async () => true,
          onRole: (_role, reason) => {
            if (reason !== 'opened') throw new Error(reason);
          },
          onReaders: () => {
            throw new Error('readers');
          },
        },
        { timings },
      );
      sessions.push(session);
      return session;
    };
    await throwing();
    const b = await throwing();
    // Both the old writer and the new one throw.
    expect(await b.takeOver()).toBe('done');
    const c = await tab(id);
    expect(await c.session.takeOver()).toBe('done');
    const messages = log.mock.calls.map(
      ([, error]) => (error as Error).message,
    );
    expect(messages).toEqual(
      expect.arrayContaining(['handed-over', 'taken', 'readers']),
    );
    log.mockRestore();
  });

  it('always writes without Web Locks', async () => {
    vi.stubGlobal('navigator', {});
    try {
      const { state, session } = await tab(++nextId);
      expect(state).toMatchObject({ role: 'writer', reason: 'opened' });
      expect(await session.takeOver()).toBe('done');
      expect(await heldProjects()).toEqual(new Set());
      expect(await withProjectLock(nextId, async () => {})).toBe(true);
      expect(await runUnlessHeld(nextId, async () => {})).toBe('done');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
