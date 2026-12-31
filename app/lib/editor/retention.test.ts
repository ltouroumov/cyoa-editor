import { describe, expect, it } from 'vitest';

import { type VersionTime, versionsToDelete } from '~/lib/editor/retention';

const at = (day: number, hour = 12, minute = 0) =>
  new Date(2026, 0, day, hour, minute);
const list = (...times: Date[]): VersionTime[] =>
  times.map((time, i) => ({ id: i + 1, time }));
const deleted = (versions: VersionTime[], currentId?: number) =>
  versionsToDelete(versions, currentId).sort((a, b) => a - b);

describe('version retention', () => {
  it('keeps the last hour whole, then the last save of an hour', () => {
    const versions = list(
      at(1, 11, 0),
      at(1, 10, 30),
      at(1, 10, 0),
      at(1, 9, 59),
      at(1, 9, 10),
    );
    expect(deleted(versions)).toEqual([5]);
  });

  it('counts versions, not age', () => {
    // One save a week: 1 recent, 20 hourly, 30 daily.
    const versions = list(
      ...Array.from({ length: 60 }, (_, i) => at(1 - 7 * i)),
    );
    expect(deleted(versions)).toEqual([52, 53, 54, 55, 56, 57, 58, 59, 60]);
  });

  it('hands the rest of a day from the hourly rule to the daily one', () => {
    // Hours 22 and 21 are recent, 20 down to 1 are the 20 hourly ones.
    const hours = Array.from({ length: 22 }, (_, i) => at(2, 22 - i));
    const versions = list(
      ...hours,
      at(2, 0, 30), // 23: newest left of day 2
      at(2, 0, 0), // 24
      at(1, 15), // 25: last of day 1
      at(1, 9), // 26
    );
    expect(deleted(versions)).toEqual([24, 26]);
  });

  it('keeps the current version', () => {
    const versions = list(at(1, 11), at(1, 9, 30), at(1, 9, 10));
    expect(deleted(versions)).toEqual([3]);
    expect(deleted(versions, 3)).toEqual([]);
  });

  it('takes any order, and nothing', () => {
    const versions = list(at(1, 9, 10), at(1, 11), at(1, 9, 30));
    expect(deleted(versions)).toEqual([1]);
    expect(deleted([])).toEqual([]);
  });

  it('keeps the same versions when run after every save', () => {
    const all = list(
      ...Array.from(
        { length: 3000 },
        (_, i) => new Date(at(1).getTime() + i * 37 * 60_000),
      ),
    );
    let kept: VersionTime[] = [];
    for (const version of all) {
      kept.push(version);
      const gone = new Set(versionsToDelete(kept));
      kept = kept.filter((v) => !gone.has(v.id));
    }
    const once = new Set(versionsToDelete(all));
    expect(kept).toEqual(all.filter((v) => !once.has(v.id)));
  });
});
