import type { ConditionTerm } from './condition';

export type Case<T> = { id: string; when: ConditionTerm; value: T };

export type SwitchCases<T> = { default: T; cases: Case<T>[] };

/**
 * A value that may depend on conditions: the first matching case wins, otherwise
 * the default applies. `T` must never be an object with a `default` key.
 */
export type Switch<T> = T | SwitchCases<T>;

export function isSwitch<T>(value: Switch<T>): value is SwitchCases<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.hasOwn(value, 'default') &&
    Object.hasOwn(value, 'cases')
  );
}
