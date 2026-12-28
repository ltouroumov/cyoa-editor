import { resolveUrl } from '~/lib/shared/url';
import { rewriteCssUrls } from '~/lib/viewer/backpackExport/sources';

export const copyStyles = (sourceDoc: Document, targetDoc: Document): void => {
  for (const styleSheet of Array.from(sourceDoc.styleSheets)) {
    let rules: CSSRule[];
    try {
      rules = Array.from(styleSheet.cssRules);
    } catch {
      // Another site's rules cannot be read, so link to the sheet instead
      if (styleSheet.href) {
        const link = targetDoc.createElement('link');
        link.rel = 'stylesheet';
        link.href = styleSheet.href;
        targetDoc.head.append(link);
      }
      continue;
    }

    // Relative addresses are relative to the sheet, which the copy is not
    const base = styleSheet.href ?? sourceDoc.baseURI;
    const style = targetDoc.createElement('style');
    style.textContent = rewriteCssUrls(
      rules.map((rule) => rule.cssText).join('\n'),
      (url) => resolveUrl(url, base),
    );
    targetDoc.head.append(style);
  }
};
