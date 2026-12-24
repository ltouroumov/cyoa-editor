import { indexBy, isNotNil, mergeRight, prop, values } from 'ramda';

import type { CacheItem } from '~/lib/shared/tables/viewer_projects';
import type {
  CacheOperation,
  CacheOptions,
  ClearOptions,
} from '~/lib/types/viewer/cache';

export const cacheKeys = (options: CacheOptions | ClearOptions): string[] =>
  [
    (options.project ?? true) ? 'project' : null,
    options.images === true ? 'images' : null,
    ...(Array.isArray(options.images)
      ? options.images.map((i) => `images.${i}`)
      : []),
  ].filter(isNotNil) as string[];

export const mergeCachedItems = (
  base: CacheItem[],
  added: CacheItem[],
): CacheItem[] =>
  values(
    mergeRight(indexBy(prop('rowId'), base), indexBy(prop('rowId'), added)),
  );

/** The cached items left after a clear operation. */
export const pruneCachedItems = (
  items: CacheItem[],
  result: { deletedAllImages?: boolean; deletedCacheItems?: string[] },
): CacheItem[] => {
  const { deletedAllImages, deletedCacheItems } = result;

  if (deletedAllImages) {
    // Remove all image entries
    return items.filter((item) => item.type !== 'images.row');
  }
  if (deletedCacheItems) {
    // Remove specific images
    return items
      .map((item) =>
        item.type === 'images.row' && deletedCacheItems.includes(item.rowId)
          ? { ...item, count: 0, size: 0 }
          : item,
      )
      .filter((item) => item.count > 0);
  }
  return items;
};

export const hasActiveOperation = (
  operations: CacheOperation[],
  projectId: string,
  key: string,
): boolean =>
  operations.some(
    (op) =>
      op.projectId === projectId &&
      op.keys.includes(key) &&
      op.status === 'running',
  );
