import type { ViewerProject } from '~/lib/types/viewer/library';

export type CacheItem = {
  type: 'images.row';
  rowId: string;
  count: number;
  size: number;
};

export type ViewerProjectCacheFields = {
  cachedAt: Date;
  cachedItems?: CacheItem[];
  origin: 'local' | 'remote';
};
export type ViewerProjectCache = ViewerProject & ViewerProjectCacheFields;
