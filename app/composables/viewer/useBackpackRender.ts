import type { ImageSourceFn } from '~/composables/viewer/backpackImageSource';
import { useBackpackStage } from '~/composables/viewer/useBackpackStage';
import { useImageCache } from '~/composables/viewer/useImageCache';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { downloadBlob, downloadUrl } from '~/lib/shared/download';
import { exportFileName } from '~/lib/viewer/backpackExport/fileNames';
import { htmlImageSource } from '~/lib/viewer/backpackExport/sources';
import { imageToDataUrl } from '~/lib/viewer/cache/images';
import { elementToSvgBlob, svgToPngUrl } from '~/lib/viewer/render';
import { toStandaloneHtml } from '~/lib/viewer/standaloneHtml';

export function useBackpackRender() {
  const { createStage } = useBackpackStage();
  const { loadImageSrc, resolveImage } = useImageCache();
  const { project, isLocal, isOriginLocal } = useViewerProjectRefs();
  const { hideRemoteImages } = useSettingRefs();

  // The file keeps the project's own image data rather than a cached copy
  const htmlSource: ImageSourceFn = async (element) => {
    const source = htmlImageSource(element.image, {
      isOriginLocal: isOriginLocal.value,
      hideRemoteImages: hideRemoteImages.value,
      baseUrl: document.baseURI,
    });
    if (source.kind === 'src') return source.src;
    if (source.kind === 'omit') return null;

    const projectId = project.value?.projectId;
    if (!isLocal.value || !projectId) return null;
    const cached = await resolveImage(projectId, element.image);
    return cached ? imageToDataUrl(cached) : null;
  };

  const exportToImage = async () => {
    const stage = await createStage(loadImageSrc);
    try {
      await stage.settle();
      const imgURL = await svgToPngUrl(await elementToSvgBlob(stage.root));
      // Ensure the URL is valid before trying to download it
      if (imgURL.startsWith('data:image/png')) {
        downloadUrl(imgURL, exportFileName('png', new Date()));
      }
    } finally {
      stage.dispose();
    }
  };

  const exportToHtml = async () => {
    const stage = await createStage(htmlSource);
    try {
      await stage.settle();
      const html = toStandaloneHtml(stage.doc, document.baseURI);
      downloadBlob(
        new Blob([html], { type: 'text/html;charset=utf-8' }),
        exportFileName('html', new Date()),
      );
    } finally {
      stage.dispose();
    }
  };

  return { exportToHtml, exportToImage };
}
