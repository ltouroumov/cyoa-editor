import type { AppDb } from '~/lib/shared/db';

export const DexieProvider = Symbol('DexieProvider') as InjectionKey<AppDb>;

export function useDexie(): AppDb {
  return inject(DexieProvider)!;
}
