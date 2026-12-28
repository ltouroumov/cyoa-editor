/**
 * Project text is untrusted, and a saved file runs on its own. The policy is
 * what forbids scripts; stripping them from the markup is a second layer.
 */
export const STANDALONE_CSP =
  "script-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

/** A style element's text is written out raw, so it must not close itself. */
export const escapeStyleText = (css: string): string =>
  css.replace(/<\/(style)/gi, '<\\/$1');

/** Browsers ignore control characters and spaces inside a URL's scheme. */
export const isScriptUrl = (value: string): boolean =>
  // eslint-disable-next-line no-control-regex
  /^javascript:/i.test(value.replace(/[\u0000-\u0020]/g, ''));
