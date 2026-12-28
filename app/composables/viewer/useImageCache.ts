import { isNil, isNotNil } from 'ramda';

import { useSettingStore } from '~/composables/viewer/useSettingStore';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { isCacheable, isUrl, resolveUrl } from '~/lib/shared/url';
import type { HasImage } from '~/lib/types/v1';
import { imageToDataUrl, readCachedImage } from '~/lib/viewer/cache/images';

export function useImageCache() {
  const { project, isLocal, isOriginLocal } = useViewerProjectRefs();
  const settingsStore = useSettingStore();

  const loadImageSrc = async (
    element: HasImage & { isPlayerPicture?: boolean },
  ): Promise<string | null> => {
    // Check if image isn't cacheable (data URL, blob, empty etc.), return the value as-is
    if (!isCacheable(element.image)) return element.image;

    // Check if Project is in OPFS Cache
    // A player's link may share a file name with a cached project image
    if (
      !element.isPlayerPicture &&
      isLocal.value &&
      isNotNil(project.value) &&
      isNotNil(project.value.projectId)
    ) {
      const cachedSrc = await loadImage(project.value.projectId, element.image);

      // Check if OPFS cache has an image, return it
      if (isNotNil(cachedSrc)) return cachedSrc;
    }

    // if fetching is not allowed, return null
    if (settingsStore.hideRemoteImages) return null;

    // fetching is allowed, check if origin is local and image is relative
    if (isOriginLocal.value && !isUrl(element.image)) {
      return null;
    }

    // Project is not in OPFS cache
    // Either origin is remote OR image is URL
    return resolveUrl(element.image, document.baseURI);
  };

  async function loadImage(
    projectId: string,
    image: string,
  ): Promise<string | null> {
    const imageObj = await readCachedImage(projectId, image);
    return isNil(imageObj) ? null : imageToDataUrl(imageObj);
  }

  return { loadImageSrc, resolveImage: readCachedImage };
}
