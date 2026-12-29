/** How the row form edits `allowedChoices`. */
import { type Switch, isSwitch } from '~/lib/types/v2/switch';

export type LimitMode = 'unlimited' | 'none' | 'limited';
type Limit = boolean | number | undefined;

export function getLimitMode(limit: Limit): LimitMode {
  if (limit === false) return 'none';
  return typeof limit === 'number' ? 'limited' : 'unlimited';
}

export function limitForMode(mode: LimitMode): Limit {
  if (mode === 'none') return false;
  return mode === 'limited' ? 1 : undefined;
}

const limitName = (limit: Limit): string => {
  if (typeof limit === 'number') return String(limit);
  return limit === false ? 'None' : 'Unlimited';
};

/** A limit on one line, for switches the form cannot edit. */
export function limitText(limit: Switch<Limit>): string {
  if (!isSwitch(limit)) return limitName(limit);

  const count = limit.cases.length;
  return `${limitName(limit.default)} (${count} ${count === 1 ? 'case' : 'cases'})`;
}
