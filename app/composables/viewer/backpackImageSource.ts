import type { InjectionKey } from 'vue';

import type { HasImage } from '~/lib/types/v1';

/** Where `ViewImage` gets an image's address from. */
export type ImageSourceFn = (
  element: HasImage & { isPlayerPicture?: boolean },
) => Promise<string | null>;

export const ImageSourceKey: InjectionKey<ImageSourceFn> =
  Symbol('imageSource');
