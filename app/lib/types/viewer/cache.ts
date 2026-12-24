import type { CacheItem } from '~/lib/shared/tables/viewer_projects';
import type { ViewerProject } from '~/lib/types/viewer/library';

export type CacheMode = 'refresh-missing' | 'refresh-existing' | 'refresh-all';

export type CacheOptions = {
  project: boolean;
  images: boolean | string[];
  mode: CacheMode;
  isOriginLocal?: boolean;
};

export type ClearOptions = {
  project?: boolean;
  images?: boolean | string[];
  abortSignal?: AbortSignal;
};

export type CacheTask = {
  type: 'cache';
  project: ViewerProject;
  options: CacheOptions;
  baseUrl: string;
};

export type ClearTask = {
  type: 'clear';
  project: ViewerProject;
  options: ClearOptions;
  baseUrl: string;
};

export type CacheEvent =
  | { type: 'init' }
  | { type: 'abort'; taskId: string }
  | (CacheTask & { taskId: string })
  | (ClearTask & { taskId: string });

export type CacheResult =
  | { taskId: string; status: 'progress'; info: string }
  | { taskId: string; status: 'completed'; cachedItems?: CacheItem[] }
  | { taskId: string; status: 'cancelled'; cachedItems?: CacheItem[] }
  | { taskId: string; status: 'failure'; error: string };

export type ClearResult =
  | { taskId: string; status: 'progress'; info: string }
  | {
      taskId: string;
      status: 'completed';
      deletedProject?: boolean;
      deletedAllImages?: boolean;
      deletedCacheItems?: string[];
    }
  // | { status: 'cancelled' }
  | { taskId: string; status: 'failure'; error: string };

export type CacheOperationStatus =
  | { status: 'running'; progress?: string }
  | { status: 'completed' }
  | { status: 'cancelled' }
  | { status: 'failure'; error: string };

export type CacheOperation = {
  projectId: string;
  taskId: string;
  keys: string[];
  name: string;
} & CacheOperationStatus;
