const sanitizeChars: Array<[string, '-' | "'" | '"']> = Object.entries({
  // EN DASH / HYPHEN (U+002D)
  '\u1806': '\u002D', // '᠆'
  '\u2010': '\u002D', // '‐'
  '\u2011': '\u002D', // '‑'
  '\u2012': '\u002D', // '‒'
  '\u2013': '\u002D', // '–'
  '\uFE58': '\u002D', // '﹘'
  '\uFE63': '\u002D', // '﹣'
  '\uFF0D': '\u002D', // '－'
  '\u2014': '\u002D', // '—'
  '\u2015': '\u002D', // '―'
  '\u2212': '\u002D', // '−'

  // SINGLE QUOTES (U+0027)
  // '\u003C': '\u0027', // '<'
  // '\u003E': '\u0027', // '>'
  '\u2018': '\u0027', // '‘'
  '\u2019': '\u0027', // '’'
  '\u02BC': '\u0027', // 'ʼ'
  '\u201A': '\u0027', // '‚'
  '\u201B': '\u0027', // '‛'
  '\u2039': '\u0027', // '‹'
  '\u203A': '\u0027', // '›'
  '\u275B': '\u0027', // '❛'
  '\u275C': '\u0027', // '❜'
  '\u276E': '\u0027', // '❮'
  '\u276F': '\u0027', // '❯'
  '\uFF07': '\u0027', // '＇'
  '\u300C': '\u0027', // '「'
  '\u300D': '\u0027', // '」'

  // // DOUBLE QUOTES (U+0022)
  '\u00AB': '\u0022', // '«'
  '\u00BB': '\u0022', // '»'
  '\u201C': '\u0022', // '“'
  '\u201D': '\u0022', // '”'
  '\u201E': '\u0022', // '„'
  '\u201F': '\u0022', // '‟'
  '\u275D': '\u0022', // '❝'
  '\u275E': '\u0022', // '❞'
  '\u2E42': '\u0022', // '⹂'
  '\u301D': '\u0022', // '〝'
  '\u301E': '\u0022', // '〞'
  '\u301F': '\u0022', // '〟'
  '\uFF02': '\u0022', // '＂'
  '\u300E': '\u0022', // '『'
  '\u300F': '\u0022', // '』'
});

/** Normalizes non-standard quotes and dashes into a uniform format.  */
export const sanitizeString = (query: string) => {
  return sanitizeChars.reduce((acc, [char, stdChar]) => {
    return acc.replaceAll(char, stdChar);
  }, query);
};

/** Strips combining diacritical marks after NFD decomposition. */
export const foldDiacritics = (s: string): string =>
  s.normalize('NFD').replace(/\p{M}/gu, '');

/** The form in which a search query is compared. */
export const normalizeSearchText = (value: string): string =>
  foldDiacritics(
    sanitizeString(value).replace(/\s+/g, ' ').trim().toLowerCase(),
  );

// Comments come first, so that the tags inside them go with them. As in a
// browser, a quote only opens a value after `=`. The lookahead ends the tag name,
// which keeps unclosed tags from backtracking badly.
const HTML_TAG =
  /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-zA-Z][^\s/>]*)(?=[\s/>])(?:=\s*"[^"]*"|=\s*'[^']*'|=(?!\s*["'])|[^>=])*>/g;
const BLOCK_TAG = /^(br|p|div|li|ul|ol|h[1-6]|table|tr|td|th)$/i;

const stripTags = (html: string): string =>
  html.replace(HTML_TAG, (_tag, name?: string) =>
    BLOCK_TAG.test(name ?? '') ? ' ' : '',
  );

/** A string from a project without its HTML. Files are not validated. */
export const visibleText = (value: unknown): string =>
  stripTags(String(value ?? ''));

/**
 * The form in which a string from a project is compared: its visible text,
 * cleaned like a query.
 */
export const normalizeProjectText = (value: unknown): string =>
  normalizeSearchText(visibleText(value));
