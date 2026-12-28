import * as R from 'ramda';

import { isUrl } from '~/lib/shared/url';
import type { HasImage } from '~/lib/types/v1';
import type { Pictures } from '~/lib/types/viewer/selection';

const DATA_RX = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+=*)$/;

/** A picture may come from a code or backup, so only these forms are shown. */
export const isPictureValue = (value: unknown): value is string =>
  typeof value === 'string' && (isUrl(value) || DATA_RX.test(value));

export const isFilePicture = (value: string): boolean =>
  value.startsWith('data:');

/** The parts of an uploaded file's data URL, or `null` for a link. */
export const splitFilePicture = (
  picture: string,
): { type: string; payload: string } | null => {
  const match = DATA_RX.exec(picture);
  return match ? { type: match[1], payload: match[2] } : null;
};

export const joinFilePicture = (type: string, payload: string): string =>
  `data:image/${type};base64,${payload}`;

export const readPictures = (value: unknown): Pictures =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (Object.fromEntries(
        Object.entries(value).filter(([, picture]) => isPictureValue(picture)),
      ) as Pictures)
    : {};

/** What a build code carries: links, and uploaded files only on request. */
export const exportablePictures = (
  pictures: Pictures,
  includeFiles: boolean,
): Pictures =>
  includeFiles
    ? pictures
    : R.pickBy((picture: string) => !isFilePicture(picture), pictures);

/** The element as it is drawn: with the player's picture in place of its own. */
export const displayedImage = <T extends HasImage>(
  element: T,
  picture: string | undefined,
): T & { isPlayerPicture?: boolean } =>
  picture
    ? {
        ...element,
        image: picture,
        imageSourceTooltip: '',
        isPlayerPicture: true,
      }
    : element;
