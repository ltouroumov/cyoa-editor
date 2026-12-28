import { isCacheable, isUrl, resolveUrl } from '~/lib/shared/url';
import { cssUrl } from '~/lib/viewer/style/values';

export type HtmlImageSource =
  { kind: 'src'; src: string } | { kind: 'cached' } | { kind: 'omit' };

/** What a downloaded HTML file shows for one of the project's images. */
export function htmlImageSource(
  image: string,
  ctx: { isOriginLocal: boolean; hideRemoteImages: boolean; baseUrl: string },
): HtmlImageSource {
  if (!image) return { kind: 'omit' };
  if (!isCacheable(image)) return { kind: 'src', src: image };
  // A project loaded from disk has no address for its relative paths
  if (ctx.isOriginLocal && !isUrl(image)) return { kind: 'cached' };
  if (ctx.hideRemoteImages) return { kind: 'omit' };
  return { kind: 'src', src: resolveUrl(image, ctx.baseUrl) };
}

// Each quoted form is consumed whole, so `url()` text inside one is not matched.
// The loops are unrolled: `(a|b)*` overflows the stack on a large data URL.
const CSS_URL_RX =
  /url\(\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)'|([^)'"\s]+))\s*\)/g;

/** Replaces every address in a piece of CSS; inline data stays as it is. */
export function rewriteCssUrls(
  css: string,
  replace: (url: string) => string,
): string {
  return css.replace(CSS_URL_RX, (match, double, single, bare) => {
    const url = String(double ?? single ?? bare).replace(/\\(["'\\()])/g, '$1');
    if (!isCacheable(url) || url.startsWith('#')) return match;
    return cssUrl(replace(url)) ?? match;
  });
}

export const isFontUrl = (url: string): boolean =>
  /\.(woff2?|ttf|otf|eot)([?#]|$)/i.test(url);
