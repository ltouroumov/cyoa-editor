/**
 * A deep copy of project data, free of reactive proxies.
 *
 * Project data is JSON by design. Ramda's `clone` slows down with the square of
 * the object count, and `structuredClone` cannot read proxies.
 */
export const copyData = <T>(data: T): T => JSON.parse(JSON.stringify(data));
