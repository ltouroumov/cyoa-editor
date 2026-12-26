import { isCacheable } from '~/lib/shared/url';

const KEYS = ['backgroundImage', 'rowBackgroundImage', 'objectBackgroundImage'];

/**
 * A CSS background is fetched by the browser itself, so the "hide remote images"
 * setting has to be applied before the styles are generated.
 */
export const withoutRemoteImages = <T extends object>(
  styling: T,
  hide: boolean,
): T => {
  if (!hide) return styling;
  const copy = { ...styling } as Record<string, unknown>;
  for (const key of KEYS) {
    if (isCacheable(String(copy[key] ?? ''))) copy[key] = '';
  }
  return copy as T;
};
