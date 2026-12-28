import { isCacheable, resolveUrl } from '~/lib/shared/url';
import {
  STANDALONE_CSP,
  escapeStyleText,
  isScriptUrl,
} from '~/lib/viewer/backpackExport/safety';
import { rewriteCssUrls } from '~/lib/viewer/backpackExport/sources';

/**
 * Serializes a rendered document into a file that works on its own: addresses
 * are absolute, and nothing in the project's text can run when it is opened.
 */
export function toStandaloneHtml(source: Document, baseUrl: string): string {
  const root = source.documentElement.cloneNode(true) as HTMLElement;
  const absolute = (url: string) =>
    isCacheable(url) && !url.startsWith('#') ? resolveUrl(url, baseUrl) : url;

  for (const element of root.querySelectorAll('script')) element.remove();
  for (const element of root.querySelectorAll('*')) {
    for (const { name, value } of Array.from(element.attributes)) {
      if (name.startsWith('on') || name === 'srcdoc' || isScriptUrl(value)) {
        element.removeAttribute(name);
      }
    }
  }
  for (const style of root.querySelectorAll('style')) {
    style.textContent = escapeStyleText(
      rewriteCssUrls(style.textContent ?? '', absolute),
    );
  }
  for (const element of root.querySelectorAll('[style]')) {
    element.setAttribute(
      'style',
      rewriteCssUrls(element.getAttribute('style')!, absolute),
    );
  }
  for (const img of root.querySelectorAll('img[src]')) {
    img.setAttribute('src', absolute(img.getAttribute('src')!));
    img.setAttribute('loading', 'lazy');
  }
  for (const link of root.querySelectorAll('a[href]')) {
    link.setAttribute('href', absolute(link.getAttribute('href')!));
  }

  const head = root.querySelector('head')!;
  head.insertAdjacentHTML(
    'afterbegin',
    '<meta charset="utf-8">' +
      `<meta http-equiv="Content-Security-Policy" content="${STANDALONE_CSP}">` +
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
  );
  return `<!DOCTYPE html>\n${root.outerHTML}`;
}
