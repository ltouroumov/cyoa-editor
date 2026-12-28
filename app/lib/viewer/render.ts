import canvasSize from 'canvas-size';
import { elementToSVG, inlineResources } from 'dom-to-svg';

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

const maxCanvasSize = async (size: number) => {
  const { width, height } = await canvasSize.maxArea({
    max: size,
    usePromise: true,
  });
  return { width, height };
};

export const elementToSvgBlob = async (node: HTMLElement): Promise<Blob> => {
  // Convert backpack to SVG
  const svgDocument = elementToSVG(node);
  // Inline external resources (fonts, images, etc) as data: URIs
  await inlineResources(svgDocument.documentElement);
  // Get SVG string
  const svgString = new XMLSerializer().serializeToString(svgDocument);
  // Create a Blob from the SVG string
  return new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
};

const createImage = async (url: string): Promise<HTMLImageElement> => {
  const img = new Image();
  // set the image src to the URL of the Blob
  img.src = url;
  // Wait until the image has loaded
  await img.decode();
  return img;
};

const renderImage = async (img: HTMLImageElement): Promise<string> => {
  // Create a canvas to draw the image to
  const canvas = document.createElement('canvas');
  // Ensure the image size is not too large for the canvas
  const { width, height } = await maxCanvasSize(
    Math.max(img.naturalWidth, img.naturalHeight),
  );
  // Set canvas dimensions to match the image
  canvas.width = Math.min(width, img.naturalWidth);
  canvas.height = Math.min(height, img.naturalHeight);
  const ctx = canvas.getContext('2d')!;
  // Draw the image to the canvas
  ctx.drawImage(img, 0, 0);
  // Get the image data as a PNG string
  const url = canvas.toDataURL('image/png');
  // Remove the canvas
  canvas.remove();

  return url;
};

export async function svgToPngUrl(svg: Blob): Promise<string> {
  const svgURL = URL.createObjectURL(svg);
  try {
    return await renderImage(await createImage(svgURL));
  } finally {
    URL.revokeObjectURL(svgURL);
  }
}
