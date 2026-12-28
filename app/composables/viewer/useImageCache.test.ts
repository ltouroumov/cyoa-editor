import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, ref, shallowRef } from 'vue';

import { useImageCache } from '~/composables/viewer/useImageCache';

vi.stubGlobal('ref', ref);
vi.stubGlobal('shallowRef', shallowRef);

const settings = { hideRemoteImages: false };
vi.mock('~/composables/viewer/useSettingStore', () => ({
  useSettingStore: () => settings,
}));
vi.mock('~/composables/viewer/useViewerProjectStore', () => ({
  useViewerProjectRefs: () => ({
    project: computed(() => ({ projectId: 'fixture' })),
    isLocal: computed(() => true),
    isOriginLocal: computed(() => false),
  }),
}));
const readCachedImage = vi.fn(async () => null);
vi.mock('~/lib/viewer/cache/images', () => ({
  readCachedImage: () => readCachedImage(),
  imageToDataUrl: vi.fn(),
}));
vi.stubGlobal('document', { baseURI: 'https://app/' });

describe('loading a player picture', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    settings.hideRemoteImages = false;
    readCachedImage.mockClear();
  });

  const picture = (image: string) =>
    ({ image, isPlayerPicture: true }) as never;

  it('never looks a link up in the offline cache', async () => {
    const src = await useImageCache().loadImageSrc(picture('https://x/a.png'));
    expect(src).toBe('https://x/a.png');
    expect(readCachedImage).not.toHaveBeenCalled();
  });

  it('obeys hidden remote images', async () => {
    settings.hideRemoteImages = true;
    expect(
      await useImageCache().loadImageSrc(picture('https://x/a.png')),
    ).toBeNull();
  });

  it('shows an uploaded file as it is', async () => {
    settings.hideRemoteImages = true;
    const data = 'data:image/png;base64,AAAA';
    expect(await useImageCache().loadImageSrc(picture(data))).toBe(data);
  });
});
