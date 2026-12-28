import { snapdom } from '@zumer/snapdom';
import { Zip, ZipPassThrough } from 'fflate';

import {
  buildPart,
  inlineImages,
  measureBlocks,
  replaceBroken,
} from '~/composables/viewer/backpackParts';
import { useBackpackStage } from '~/composables/viewer/useBackpackStage';
import { useImageCache } from '~/composables/viewer/useImageCache';
import { downloadBlob } from '~/lib/shared/download';
import {
  exportFileName,
  partFileName,
} from '~/lib/viewer/backpackExport/fileNames';
import { partScale, planParts } from '~/lib/viewer/backpackExport/parts';

const MAX_PART_HEIGHT = 8000;
/** Room for the padding and margins a part has around its pieces. */
const PART_PADDING = 100;

const capture = async (element: HTMLElement): Promise<Blob> => {
  const { width, height } = element.getBoundingClientRect();
  if (!width || !height) throw new Error('A part came out empty');
  const result = await snapdom(element, {
    scale: partScale(width, height),
    dpr: 1,
    embedFonts: true,
  });
  return result.toBlob({ format: 'png' });
};

const aborted = (signal: AbortSignal): Promise<never> =>
  new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), {
      once: true,
    });
  });

export function useBackpackImageExport() {
  const { createStage } = useBackpackStage();
  const { loadImageSrc } = useImageCache();

  /** `total` is 0 until the parts are planned. */
  const progress = ref<{ part: number; total: number } | null>(null);
  const failedImages = ref(0);
  const error = ref<string | null>(null);
  let controller: AbortController | null = null;

  const render = async (signal: AbortSignal) => {
    const stage = await createStage(loadImageSrc);
    try {
      // A scrollbar would take its width out of the image
      stage.doc.documentElement.style.overflow = 'hidden';
      await Promise.race([stage.settle(), aborted(signal)]);
      signal.throwIfAborted();

      const { root, doc } = stage;
      // Remembered across parts, so a dead host is waited for only once
      const failed = new Set<string>();
      // Before measuring: a placeholder is not the size of a broken image
      await replaceBroken(root, failed);
      const parts = planParts(
        measureBlocks(root),
        MAX_PART_HEIGHT - PART_PADDING,
      );
      const total = Math.max(parts.length, 1);

      // Zipped as they come; PNGs are compressed already
      const zipped: Blob[] = [];
      let zipError: Error | null = null;
      const zip = new Zip((err, chunk) => {
        if (err) zipError = err;
        else zipped.push(new Blob([chunk as BlobPart]));
      });
      let single: Blob | null = null;

      for (let index = 0; index < total; index++) {
        signal.throwIfAborted();
        progress.value = { part: index + 1, total };

        // An empty backpack has nothing to cut, so it is taken whole
        const items = parts[index]?.flatMap((block) => block.items);
        const part = items ? buildPart(root, items) : root;
        // The original leaves the page, so that only the part is laid out
        if (part !== root) {
          root.remove();
          doc.body.append(part);
        }
        await inlineImages(part, signal, failed);
        const png = await capture(part);
        if (part !== root) part.remove();

        if (total === 1) {
          single = png;
        } else {
          const file = new ZipPassThrough(partFileName(index, total));
          zip.add(file);
          file.push(new Uint8Array(await png.arrayBuffer()), true);
        }
      }
      signal.throwIfAborted();

      if (single) {
        downloadBlob(single, exportFileName('png', new Date()));
      } else {
        zip.end();
        if (zipError) throw zipError;
        downloadBlob(
          new Blob(zipped, { type: 'application/zip' }),
          exportFileName('zip', new Date()),
        );
      }
      failedImages.value = failed.size;
    } finally {
      stage.dispose();
    }
  };

  const exportToImage = async () => {
    if (controller) return;
    controller = new AbortController();
    const { signal } = controller;
    progress.value = { part: 0, total: 0 };
    failedImages.value = 0;
    error.value = null;
    try {
      await render(signal);
    } catch (cause) {
      if (!signal.aborted) {
        console.error(cause);
        error.value = cause instanceof Error ? cause.message : String(cause);
      }
    } finally {
      controller = null;
      progress.value = null;
    }
  };

  const cancel = () => controller?.abort();

  return { exportToImage, cancel, progress, failedImages, error };
}
