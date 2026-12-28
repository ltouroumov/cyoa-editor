import { h, render } from 'vue';

import BackpackExportWrapper from '~/components/viewer/backpack/BackpackExportWrapper.vue';
import type { ImageSourceFn } from '~/composables/viewer/backpackImageSource';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import { isUrl } from '~/lib/shared/url';
import { copyStyles } from '~/lib/viewer/render';

/** Exports are laid out at this width whatever the screen is. */
export const STAGE_WIDTH = 2000;
const LOAD_TIMEOUT = 30_000;

export type Stage = {
  doc: Document;
  /** After `settle()`, a copy that later changes in the app do not reach. */
  readonly root: HTMLElement;
  /**
   * Resolves once every image has an address and has loaded or failed, and
   * freezes the backpack as it then is.
   */
  settle(): Promise<void>;
  dispose(): void;
};

const loaded = (element: HTMLImageElement | HTMLLinkElement): Promise<void> =>
  new Promise((resolve) => {
    if ('complete' in element && element.complete) return resolve();
    const done = () => resolve();
    element.addEventListener('load', done, { once: true });
    element.addEventListener('error', done, { once: true });
    setTimeout(done, LOAD_TIMEOUT);
  });

// A `srcdoc` frame, unlike a bare one, is in standards mode once loaded
const createFrame = (): Promise<HTMLIFrameElement> =>
  new Promise((resolve) => {
    const frame = document.createElement('iframe');
    Object.assign(frame.style, {
      position: 'fixed',
      left: `-${STAGE_WIDTH * 2}px`,
      top: '0',
      width: `${STAGE_WIDTH}px`,
      height: '1200px',
      border: '0',
    });
    frame.setAttribute('aria-hidden', 'true');
    frame.srcdoc = '<!DOCTYPE html><html><head></head><body></body></html>';
    frame.addEventListener('load', () => resolve(frame), { once: true });
    document.body.appendChild(frame);
  });

/** An off-screen document holding the backpack, ready to be exported. */
export function useBackpackStage() {
  const appContext = useNuxtApp().vueApp._context;
  const { hideRemoteImages } = useSettingRefs();

  const createStage = async (source: ImageSourceFn): Promise<Stage> => {
    const frame = await createFrame();
    const doc = frame.contentDocument!;
    const pending: Promise<unknown>[] = [];
    const imageSource: ImageSourceFn = (element) => {
      const request = source(element);
      pending.push(request);
      return request;
    };

    const vNode = h(BackpackExportWrapper, { imageSource });
    // Without it, app-wide components and plugins do not resolve
    vNode.appContext = appContext;
    let mounted = true;
    const unmount = () => {
      if (mounted) render(null, doc.body);
      mounted = false;
    };
    const dispose = () => {
      unmount();
      frame.remove();
    };

    let root: HTMLElement;
    try {
      copyStyles(window.document, doc);
      doc.documentElement.classList.add('dark-theme');
      render(vNode, doc.body);
      root = doc.getElementById('backpack')!;
    } catch (error) {
      dispose();
      throw error;
    }

    const settle = async () => {
      // Rendering one image can ask for more
      for (let waited = -1; pending.length > waited;) {
        waited = pending.length;
        await Promise.allSettled(pending);
        await nextTick();
      }

      // Images inside project text never pass through the source function
      if (hideRemoteImages.value) {
        for (const img of doc.querySelectorAll('img')) {
          if (isUrl(img.getAttribute('src') ?? '')) img.removeAttribute('src');
        }
      }

      await Promise.all([
        ...Array.from(doc.querySelectorAll('link'), loaded),
        ...Array.from(
          doc.querySelectorAll<HTMLImageElement>('img[src]'),
          loaded,
        ),
      ]);
      await doc.fonts.ready;

      const still = root.cloneNode(true) as HTMLElement;
      unmount();
      doc.body.replaceChildren(still);
      root = still;
    };

    return {
      doc,
      get root() {
        return root;
      },
      settle,
      dispose,
    };
  };

  return { createStage };
}
