import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSaveScheduler } from '~/lib/editor/autoSave';

function setup() {
  let version = 0;
  const calls: { manual: boolean }[] = [];
  const pending: { resolve(): void; reject(e: Error): void }[] = [];
  const onError = vi.fn();
  // An edit a form still holds back; `beforeSave` lets it through.
  const form = { held: false };
  const scheduler = createSaveScheduler({
    changeVersion: () => version,
    beforeSave: () => {
      if (!form.held) return;
      form.held = false;
      version++;
    },
    save: (request) => {
      calls.push(request);
      return new Promise<void>((resolve, reject) =>
        pending.push({ resolve, reject }),
      );
    },
    onError,
    onState: () => {},
  });
  const edit = () => {
    version++;
    scheduler.changed();
  };
  const finish = async (error?: Error) => {
    const next = pending.shift()!;
    if (error) next.reject(error);
    else next.resolve();
    await vi.advanceTimersByTimeAsync(0);
  };
  return { scheduler, calls, onError, edit, finish, form };
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const failure = new Error('full');

describe('save scheduler', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('saves 5 s after a change', async () => {
    const { calls, edit } = setup();
    edit();
    await advance(4999);
    expect(calls).toEqual([]);
    await advance(1);
    expect(calls).toEqual([{ manual: false }]);
  });

  it('keeps the delay while typing', async () => {
    const { calls, edit } = setup();
    for (let i = 0; i < 5; i++) {
      edit();
      await advance(1000);
    }
    expect(calls).toHaveLength(1);
  });

  it('keeps an edit made during a save unsaved', async () => {
    const { scheduler, calls, edit, finish } = setup();
    edit();
    await advance(5000);
    edit();
    await finish();
    expect(scheduler.isDirty()).toBe(true);
    await advance(5000);
    expect(calls).toHaveLength(2);
    await finish();
    expect(scheduler.isDirty()).toBe(false);
  });

  it('stays clean when it is reset during a save', async () => {
    const { scheduler, edit, finish } = setup();
    edit();
    await advance(5000);
    edit();
    scheduler.reset();
    await finish();
    expect(scheduler.isDirty()).toBe(false);
  });

  it('runs one save at a time', async () => {
    const { scheduler, calls, edit, finish } = setup();
    edit();
    await advance(5000);
    void scheduler.save();
    void scheduler.save();
    expect(calls).toHaveLength(1);
    await finish();
    expect(calls).toEqual([{ manual: false }, { manual: true }]);
    await finish();
    expect(calls).toHaveLength(2);
  });

  it('recovers from a failure', async () => {
    const { scheduler, calls, edit, finish } = setup();
    edit();
    await advance(5000);
    await finish(failure);
    edit();
    await advance(5000);
    expect(calls).toHaveLength(2);
    expect(scheduler.isDirty()).toBe(true);
  });

  it('reports a failing streak once', async () => {
    const { onError, edit, finish } = setup();
    for (let i = 0; i < 3; i++) {
      edit();
      await advance(5000);
      await finish(failure);
    }
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it('reports every failed request', async () => {
    const { scheduler, onError, edit, finish } = setup();
    edit();
    await advance(5000);
    await finish(failure);
    const result = scheduler.save();
    await finish(failure);
    await expect(result).resolves.toBe(false);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('flushes what is unsaved', async () => {
    const { scheduler, calls, edit, finish } = setup();
    edit();
    const result = scheduler.flush();
    await finish();
    await expect(result).resolves.toBe(true);
    expect(calls).toHaveLength(1);
  });

  it('has nothing to flush when clean', async () => {
    const { scheduler, calls } = setup();
    await expect(scheduler.flush()).resolves.toBe(true);
    expect(calls).toEqual([]);
  });

  it('flushes edits made while flushing', async () => {
    const { scheduler, calls, edit, finish } = setup();
    edit();
    const result = scheduler.flush();
    edit();
    await finish();
    await finish();
    await expect(result).resolves.toBe(true);
    expect(calls).toHaveLength(2);
  });

  it('flushes an edit a form took during the save', async () => {
    const { scheduler, calls, edit, finish, form } = setup();
    edit();
    const result = scheduler.flush();
    form.held = true;
    await finish();
    expect(calls).toHaveLength(2);
    await finish();
    await expect(result).resolves.toBe(true);
    expect(scheduler.isDirty()).toBe(false);
  });

  it('flushes a save that was queued behind the running one', async () => {
    const { scheduler, calls, finish } = setup();
    // Nothing is unsaved, so `flush` only waits for the running save.
    void scheduler.save();
    let result: boolean | undefined;
    void scheduler.flush().then((saved) => (result = saved));
    void scheduler.save();
    await finish();
    expect(calls).toHaveLength(2);
    expect(result).toBeUndefined();
    await finish();
    expect(result).toBe(true);
  });

  it('takes what forms hold into an automatic save', async () => {
    const { scheduler, edit, finish, form } = setup();
    edit();
    form.held = true;
    await advance(5000);
    await finish();
    expect(form.held).toBe(false);
    expect(scheduler.isDirty()).toBe(false);
  });

  it('reports a failed flush', async () => {
    const { scheduler, onError, edit, finish } = setup();
    edit();
    const result = scheduler.flush();
    await finish(failure);
    await expect(result).resolves.toBe(false);
    expect(scheduler.isDirty()).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('saves on the interval', async () => {
    const { scheduler, calls, edit } = setup();
    scheduler.setInterval(60000);
    edit();
    await advance(59999);
    expect(calls).toEqual([]);
    await advance(1);
    expect(calls).toHaveLength(1);
  });

  it('does nothing when disabled', async () => {
    const { scheduler, calls, edit } = setup();
    edit();
    scheduler.setInterval('off');
    edit();
    await advance(600000);
    expect(calls).toEqual([]);
  });

  it('counts what is loaded as saved on reset', async () => {
    const { scheduler, calls, edit } = setup();
    edit();
    scheduler.reset();
    await advance(600000);
    expect(calls).toEqual([]);
    expect(scheduler.isDirty()).toBe(false);
  });
});

describe('replacing the open project', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('saves first, and does nothing when that fails', async () => {
    const { scheduler, edit, finish } = setup();
    const work = vi.fn(async () => {});
    edit();
    const done = scheduler.replace(work);
    expect(work).not.toHaveBeenCalled();
    await finish(new Error('full'));
    expect(await done).toBe(false);
    expect(work).not.toHaveBeenCalled();
  });

  it('holds saves back until the work is done, then counts as saved', async () => {
    const { scheduler, calls, edit } = setup();
    let release!: () => void;
    const done = scheduler.replace(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    await vi.advanceTimersByTimeAsync(0);
    edit();
    void scheduler.save();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual([]);
    release();
    expect(await done).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    // The queued save runs afterwards, on what replaced the project.
    expect(calls).toEqual([{ manual: true }]);
  });

  it('runs the work only after a save queued during the first', async () => {
    const { scheduler, calls, edit, finish } = setup();
    const work = vi.fn(async () => {});
    edit();
    const done = scheduler.replace(work);
    void scheduler.save();
    await finish();
    expect(calls).toHaveLength(2);
    expect(work).not.toHaveBeenCalled();
    await finish();
    expect(await done).toBe(true);
    expect(work).toHaveBeenCalledOnce();
  });

  it('counts an edit of the replaced project as saved', async () => {
    const { scheduler, edit } = setup();
    await scheduler.replace(async () => edit());
    expect(scheduler.isDirty()).toBe(false);
  });

  it('still saves an edit made while the content was kept', async () => {
    const { scheduler, calls, edit } = setup();
    await scheduler.replace(async () => edit(), { keepsContent: true });

    expect(scheduler.isDirty()).toBe(true);
    await advance(5000);
    expect(calls).toEqual([{ manual: false }]);
  });

  it('passes on a failure and keeps saving', async () => {
    const { scheduler, calls, edit } = setup();
    await expect(
      scheduler.replace(() => Promise.reject(new Error('gone'))),
    ).rejects.toThrow('gone');
    edit();
    void scheduler.save();
    expect(calls).toHaveLength(1);
  });
});
