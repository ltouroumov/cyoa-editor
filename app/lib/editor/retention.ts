/** Which versions of a project are old enough to be deleted. */
export type VersionTime = { id: number; time: Date };

const RECENT_MS = 60 * 60 * 1000;
const HOURLY_COUNT = 20;
const DAILY_COUNT = 30;

// Local time, as that is the author's idea of an hour and a day.
const dayOf = (time: Date) =>
  new Date(time.getFullYear(), time.getMonth(), time.getDate()).getTime();
const hourOf = (time: Date) =>
  new Date(
    time.getFullYear(),
    time.getMonth(),
    time.getDate(),
    time.getHours(),
  ).getTime();

/**
 * Keeps every version of the last hour, then the last save of each of 20 hours,
 * then of each of 30 days. Each rule starts where the one before stopped.
 */
export function versionsToDelete(
  versions: VersionTime[],
  currentId?: number,
): number[] {
  const newestFirst = [...versions].sort(
    (a, b) => b.time.getTime() - a.time.getTime(),
  );
  const latest = newestFirst[0]?.time.getTime() ?? 0;

  const unwanted: number[] = [];
  let hourly = 0;
  let daily = 0;
  let lastHour: number | undefined;
  let lastDay: number | undefined;

  for (const { id, time } of newestFirst) {
    const hour = hourOf(time);
    const day = dayOf(time);

    let keep = false;
    if (latest - time.getTime() <= RECENT_MS) {
      keep = true;
    } else if (hour !== lastHour) {
      if (hourly < HOURLY_COUNT) {
        keep = true;
        lastHour = hour;
        hourly++;
      } else if (day !== lastDay && daily < DAILY_COUNT) {
        keep = true;
        lastDay = day;
        daily++;
      }
    }

    if (!keep && id !== currentId) unwanted.push(id);
  }
  return unwanted;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** How many versions a project deleted this long ago keeps; 0 removes it. */
export function deletedKeepCount(ageMs: number): number {
  if (ageMs < 10 * DAY_MS) return Infinity;
  if (ageMs < 21 * DAY_MS) return 10;
  if (ageMs < 30 * DAY_MS) return 1;
  return 0;
}

/** All but the `count` latest versions, the current one counted among those. */
export function versionsBeyondLatest(
  versions: VersionTime[],
  count: number,
  currentId?: number,
): number[] {
  const rank = ({ id, time }: VersionTime) =>
    id === currentId ? Infinity : time.getTime();
  return [...versions]
    .sort((a, b) => rank(b) - rank(a))
    .slice(count)
    .map((version) => version.id);
}
