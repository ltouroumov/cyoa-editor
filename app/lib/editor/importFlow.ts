/**
 * What comes before an import: saving what is open, then comparing. Both take
 * time, in which the author can close the dialog; nothing may be imported then.
 */
export async function prepareImport<T>({
  save,
  check,
  isAbandoned,
}: {
  /** `false`: not saved. */
  save: () => Promise<boolean>;
  check: () => Promise<T>;
  isAbandoned: () => boolean;
}): Promise<T | undefined> {
  if (isAbandoned() || !(await save()) || isAbandoned()) return undefined;
  const result = await check();
  return isAbandoned() ? undefined : result;
}
