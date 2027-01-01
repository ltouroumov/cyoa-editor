import { visibleText } from '~/lib/shared/searchText';

const NAMED: Record<string, string> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  nbsp: '\u00A0',
  quot: '"',
};

const ENTITY = /&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi;

const decode = (
  entity: string,
  hex?: string,
  decimal?: string,
  name?: string,
): string => {
  if (name) return NAMED[name] ?? entity;
  const code = parseInt(hex ?? decimal!, hex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
};

/**
 * A project string as it reads: without HTML, its entities decoded. The
 * editor's rich-text field saves spaces and quotes as entities.
 */
export const plainText = (value: unknown): string =>
  visibleText(value).replace(ENTITY, decode);
