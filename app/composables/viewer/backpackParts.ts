import {
  type Block,
  type Box,
  groupLines,
} from '~/lib/viewer/backpackExport/parts';
import { placeholderImage } from '~/lib/viewer/backpackExport/placeholder';
import { rewriteCssUrls } from '~/lib/viewer/backpackExport/sources';

const ITEM = 'data-export-item';
const LOAD_TIMEOUT = 30_000;

/**
 * Cuts the drawn backpack into the pieces a part may be made of: the title,
 * each row's header, each line of cards and the notes.
 */
export function measureBlocks(root: HTMLElement): Block[] {
  const origin = root.getBoundingClientRect().top;
  let count = 0;

  const mark = (element: Element): Box => {
    const item = count++;
    element.setAttribute(ITEM, String(item));
    const { top, bottom } = element.getBoundingClientRect();
    return { item, top: top - origin, bottom: bottom - origin };
  };
  const join = (elements: Element[], keepWithNext: boolean): Block[] => {
    if (elements.length === 0) return [];
    const boxes = elements.map(mark);
    return [
      {
        top: Math.min(...boxes.map((box) => box.top)),
        bottom: Math.max(...boxes.map((box) => box.bottom)),
        items: boxes.map((box) => box.item),
        keepWithNext,
      },
    ];
  };
  const find = (parent: Element, selector: string) =>
    Array.from(parent.querySelectorAll(selector));

  return [
    ...join(
      find(
        root,
        ':scope > .backpack-container > .project-title, :scope > .backpack-container > .pack-info-container',
      ),
      true,
    ),
    ...find(root, '.pack-row').flatMap((row) => [
      ...join(
        find(
          row,
          ':scope > .project-row > .row-image, :scope > .project-row > .row-header',
        ),
        true,
      ),
      ...groupLines(
        find(row, ':scope > .project-row > .row > :not(style)').map(mark),
      ),
    ]),
    // The notes sit beside the backpack itself
    ...join(find(root, ':scope > div:not(.backpack-container)'), false),
  ];
}

/** A copy of the backpack holding only the given pieces. */
export function buildPart(root: HTMLElement, items: number[]): HTMLElement {
  const wanted = new Set(items.map(String));
  const part = root.cloneNode(true) as HTMLElement;
  for (const element of part.querySelectorAll(`[${ITEM}]`)) {
    if (!wanted.has(element.getAttribute(ITEM)!)) element.remove();
  }
  for (const row of part.querySelectorAll('.pack-row')) {
    if (!row.querySelector(`[${ITEM}]`)) row.remove();
  }
  return part;
}

const toDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * Turns every picture in a part into inline data, so that the capture reads
 * nothing over the network. Returns the addresses that could not be read.
 */
export async function inlineImages(
  part: HTMLElement,
  signal: AbortSignal,
): Promise<{ failed: Set<string> }> {
  const view = part.ownerDocument.defaultView!;
  const failed = new Set<string>();
  const requests = new Map<string, Promise<string | null>>();

  const read = (url: string) => {
    let request = requests.get(url);
    if (!request) {
      request = fetch(url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(LOAD_TIMEOUT)]),
      })
        .then(async (response) => {
          if (!response.ok) throw new Error(response.statusText);
          return toDataUrl(await response.blob());
        })
        .catch(() => {
          signal.throwIfAborted();
          failed.add(url);
          return null;
        });
      requests.set(url, request);
    }
    return request;
  };

  const images = Array.from(part.querySelectorAll('img[src]'), async (node) => {
    const img = node as HTMLImageElement;
    if (!img.src.startsWith('data:')) {
      const data = await read(img.src);
      img.src = data ?? placeholderImage(img.naturalWidth, img.naturalHeight);
    }
    await img.decode().catch(() => {});
  });

  // Only the backgrounds in use, not every one the style sheets name
  const elements = [part, ...part.querySelectorAll<HTMLElement>('*')];
  const backgrounds = elements.map(async (element) => {
    const value = view.getComputedStyle(element).backgroundImage;
    if (!value.includes('url(')) return;
    const found: string[] = [];
    rewriteCssUrls(value, (url) => (found.push(url), url));
    if (found.length === 0) return;
    const data = new Map(
      await Promise.all(
        found.map(async (url) => [url, await read(url)] as const),
      ),
    );
    element.style.backgroundImage = rewriteCssUrls(
      value,
      (url) => data.get(url) ?? placeholderImage(0, 0),
    );
  });

  await Promise.all([...images, ...backgrounds]);
  return { failed };
}
