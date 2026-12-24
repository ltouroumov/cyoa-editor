import { h, render } from 'vue';

import BackpackExportWrapper from '~/components/viewer/backpack/BackpackExportWrapper.vue';
import { downloadUrl } from '~/lib/shared/download';
import {
  copyStyles,
  elementToSvgBlob,
  loadFrame,
  openWindow,
  svgToPngUrl,
} from '~/lib/viewer/render';

export function useBackpackRender() {
  const config = useRuntimeConfig();
  const exportPage = `${config.app.baseURL}export.html`;

  const renderBackpack = (doc: Document): HTMLElement => {
    copyStyles(window.document, doc);
    doc.documentElement.classList.add('dark-theme');

    const vNode = h(BackpackExportWrapper, {});
    render(vNode, doc.body);
    return doc.getElementById('backpack')!;
  };

  const exportToImage = async () => {
    // Render the backpack inside a hidden iframe
    const frame = await loadFrame(exportPage);
    const node = renderBackpack(frame.contentDocument!);
    // Wait for the renderer to catch up
    await nextTick();

    // Render the frame body into an image using SVG and canvas
    const imgURL = await svgToPngUrl(await elementToSvgBlob(node));

    // Ensure the URL is valid before trying to download it
    if (imgURL.startsWith('data:image/png')) {
      downloadUrl(imgURL, `backpack-${new Date().toLocaleString()}.png`);
    }

    frame.remove();
  };

  const exportToHtml = async () => {
    const win = await openWindow(exportPage);
    renderBackpack(win.document);
  };

  return { exportToHtml, exportToImage };
}
