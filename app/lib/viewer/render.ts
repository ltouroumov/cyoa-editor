import canvasSize from 'canvas-size';
import { elementToSVG, inlineResources } from 'dom-to-svg';

export const copyStyles = (sourceDoc: Document, targetDoc: Document): void => {
  for (const styleSheet of Array.from(sourceDoc.styleSheets)) {
    if (styleSheet.cssRules) {
      // for <style> elements
      const nwStyleElement = sourceDoc.createElement('style');

      for (const cssRule of Array.from(styleSheet.cssRules)) {
        // write the text of each rule into the body of the style element
        nwStyleElement.append(sourceDoc.createTextNode(cssRule.cssText));
      }

      targetDoc.head.append(nwStyleElement);
    } else if (styleSheet.href) {
      // for <link> elements loading CSS from a URL
      const nwLinkElement = sourceDoc.createElement('link');

      nwLinkElement.rel = 'stylesheet';
      nwLinkElement.href = styleSheet.href;
      targetDoc.head.append(nwLinkElement);
    }
  }
};

export const loadFrame = (url: string): Promise<HTMLIFrameElement> =>
  new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.style.visibility = 'hidden';
    frame.loading = 'eager';
    frame.src = url;
    frame.addEventListener('load', () => {
      resolve(frame);
    });
    frame.addEventListener('error', (e) => {
      reject(e);
    });
    document.body.appendChild(frame);
  });

export const openWindow = (url: string): Promise<Window> =>
  new Promise((resolve, reject) => {
    const wRef = window.open(url, '_blank');
    if (!wRef) {
      reject(new Error('Failed to create window'));
      return;
    }

    wRef.addEventListener('load', () => {
      resolve(wRef);
    });
  });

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
