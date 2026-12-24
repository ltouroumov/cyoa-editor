import {
  append,
  clone,
  isNil,
  isNotNil,
  mergeRight,
  omit,
  propEq,
} from 'ramda';
import { match } from 'ts-pattern';
import { onScopeDispose } from 'vue';

import { useDexie } from '~/composables/shared/useDexie';
import { useLiveQuery } from '~/composables/shared/useLiveQuery';
import { useCacheWorker } from '~/composables/viewer/useCacheWorker';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { useViewerRefs } from '~/composables/viewer/useViewerStore';
import { bufferToString } from '~/lib/shared/buffer';
import { readFileContents } from '~/lib/shared/file';
import type {
  CacheItem,
  ViewerProjectCache,
} from '~/lib/shared/tables/viewer_projects';
import { resolveUrl } from '~/lib/shared/url';
import type { Project } from '~/lib/types/v1';
import type {
  CacheOperation,
  CacheOperationStatus,
  CacheOptions,
  CacheResult,
  ClearOptions,
  ClearResult,
} from '~/lib/types/viewer/cache';
import type {
  LibraryData,
  ProjectListEntry,
  ViewerProject,
} from '~/lib/types/viewer/library';
import { downloadFile, formatBytes } from '~/lib/viewer/cache/utils';
import {
  cacheKeys,
  hasActiveOperation,
  mergeCachedItems,
  pruneCachedItems,
} from '~/lib/viewer/library/cacheState';
import { buildLocalProjectEntry } from '~/lib/viewer/library/localProject';
import {
  readProjectFile,
  removeProjectDir,
  writeProjectFile,
} from '~/lib/viewer/library/projectFiles';
import { mergeProjectLists } from '~/lib/viewer/library/projectList';
import { fetchLibrary } from '~/lib/viewer/library/remote';

type Subscription = { unsubscribe: () => void };

const CLEANUP_DELAY_SUCCESS = 3000;
const CLEANUP_DELAY_FAILURE = 10000;

export function useViewerLibrary() {
  const dexie = useDexie();
  const worker = useCacheWorker();
  const { librarySettings, remoteProjectList } = useViewerRefs();
  const $store = useViewerProjectStore();

  const cacheOperations = ref<CacheOperation[]>([]);
  const subscriptions: Subscription[] = [];
  let isDisposed = false;

  const performCleanup = () => {
    // Kill the worker
    worker.closeWorker();
    // Clear subscriptions
    subscriptions.forEach((sub) => sub.unsubscribe());
  };

  const checkAndCleanup = () => {
    if (!isDisposed) return;

    // Check if there are any running tasks left
    const hasRunningTasks = cacheOperations.value.some(
      (op) => op.status === 'running',
    );

    if (!hasRunningTasks) {
      performCleanup();
    } else {
      // Check again after a short delay
      setTimeout(() => checkAndCleanup(), 1000);
    }
  };

  onScopeDispose(() => {
    isDisposed = true;

    // Cancel all running tasks
    cacheOperations.value.forEach((op) => {
      if (op.status === 'running') {
        worker.publishSync({ type: 'abort', taskId: op.taskId });
      }
    });

    checkAndCleanup();
  });

  const startOperation = (
    taskId: string,
    projectId: string,
    keys: string[],
    name: string,
  ): void => {
    cacheOperations.value = append(
      { status: 'running', taskId, projectId, keys, name },
      cacheOperations.value,
    );
  };
  const updateOperation = (
    taskId: string,
    status: CacheOperationStatus,
  ): void => {
    cacheOperations.value = cacheOperations.value.map(
      (op: CacheOperation): CacheOperation =>
        op.taskId === taskId
          ? mergeRight<CacheOperation, CacheOperationStatus>(op, status)
          : op,
    );
  };
  const clearOperation = (taskId: string): void => {
    cacheOperations.value = cacheOperations.value.filter(
      (op) => op.taskId !== taskId,
    );
  };

  const scheduleCleanup = (
    taskId: string,
    delay: number = CLEANUP_DELAY_SUCCESS,
  ) => {
    setTimeout(() => {
      clearOperation(taskId);
    }, delay);
  };
  const isOperationActive = (projectId: string, key: string) => {
    return hasActiveOperation(cacheOperations.value, projectId, key);
  };

  const localProjectList = useLiveQuery<ViewerProject[]>(() => {
    return dexie.viewer_projects_cache.toArray();
  });

  const projectList = computed(() => {
    return mergeProjectLists(
      localProjectList.value || [],
      remoteProjectList.value || [],
    );
  });

  const getProject = (id: string): ProjectListEntry | undefined => {
    return projectList.value.find(propEq(id, 'id'));
  };

  const createLocalProject = async (
    data: string,
  ): Promise<ViewerProjectCache> => {
    const projectData = JSON.parse(data) as Project;
    const projectId = projectData.$projectId ?? `local-${crypto.randomUUID()}`;
    const projectTitle = projectData.rows[0].title;

    let existing = await dexie.viewer_projects_cache.get(projectId);
    if (isNil(existing)) {
      existing = await dexie.viewer_projects_cache
        .where({ title: projectTitle, origin: 'local' })
        .first();
    }

    const project = buildLocalProjectEntry(
      projectData,
      existing,
      projectId,
      new Date(),
    );
    await dexie.viewer_projects_cache.put(project);
    // Write the project file contents to the cache directory
    await writeProjectFile(project.id, data);

    return project;
  };

  const addProject = async (file: File, load?: boolean) => {
    // Load the file contents into memory
    const data = await readFileContents(file);
    // Add the project to the local projects list
    const project = await createLocalProject(data);

    if (load) {
      // Load the project into the viewer
      await $store.loadProject(async (setProgress) => {
        await setProgress(`Loading ${project.title} ...`);
        return {
          fileContents: data,
          fileName: file.name,
          local: true,
          projectId: project.id,
          origin: 'local',
        };
      });
    }
  };

  const loadProject = async (id: string, options?: { live?: boolean }) => {
    const project = projectList.value.find(propEq(id, 'id'));
    if (!project) return; // project not found

    if (
      project.source === 'remote' ||
      (project.origin === 'remote' && options?.live)
    ) {
      await loadRemoteFile(project);
    } else if (project.source === 'cached' || project.source === 'local') {
      await loadCachedProject(project);
    }
  };

  const cacheProject = async (
    id: string,
    options: CacheOptions,
  ): Promise<void> => {
    const project = projectList.value.find(propEq(id, 'id'));
    if (!project) return; // project not found

    if (project.source === 'local') {
      // For local projects, we only support caching images (as the project file is already local)
      if (!options.images) return;
      options.project = false;
    }

    options.isOriginLocal = project.origin === 'local';
    const resolvedFileUrl = resolveUrl(project.file_url, document.baseURI);
    const projectWithResolvedUrl = { ...project, file_url: resolvedFileUrl };

    const { taskId, events } = await worker.submitTask({
      type: 'cache',
      project: projectWithResolvedUrl,
      options,
      baseUrl: document.baseURI,
    });

    const keys = cacheKeys(options);

    const name =
      (options.project ?? true) ? 'Download project' : 'Download images';

    startOperation(taskId, project.id, keys, name);

    const updateProjectCacheState = async (
      projectId: string,
      newItems: CacheItem[] = [],
    ) => {
      const modifications = await dexie.viewer_projects_cache
        .where('id')
        .equals(projectId)
        .modify((p) => {
          p.cachedItems = mergeCachedItems(p.cachedItems ?? [], newItems);
          p.cachedAt = new Date();
        });

      if (modifications === 0) {
        // deep clone the project otherwise it will contain vue proxy objects :/
        const rawProject = clone(project);
        await dexie.viewer_projects_cache.put({
          ...omit(['source', 'origin'], rawProject),
          origin: 'remote',
          cachedAt: new Date(),
          cachedItems: newItems,
        });
      }
    };

    // read the stream of messages from the worker until the cache operation is complete
    const subscription = events.subscribe(async (msg: CacheResult) => {
      subscriptions.push(subscription);
      await match(msg)
        .with({ status: 'progress' }, async (progress) => {
          updateOperation(progress.taskId, {
            status: 'running',
            progress: progress.info,
          });
        })
        .with({ status: 'completed' }, async (event) => {
          await updateProjectCacheState(project.id, event.cachedItems);

          updateOperation(event.taskId, {
            status: 'completed',
          });
          scheduleCleanup(event.taskId, CLEANUP_DELAY_SUCCESS);
        })
        .with({ status: 'cancelled' }, async (event) => {
          console.log(
            `[useViewerLibrary] Received cancelled event for ${event.taskId}`,
            event,
          );
          if (event.cachedItems) {
            await updateProjectCacheState(project.id, event.cachedItems);
          }

          updateOperation(event.taskId, {
            status: 'cancelled',
          });
          subscription.unsubscribe();
          scheduleCleanup(event.taskId, CLEANUP_DELAY_SUCCESS);
        })
        .with({ status: 'failure' }, async (event) => {
          updateOperation(event.taskId, {
            status: 'failure',
            error: event.error,
          });
          scheduleCleanup(event.taskId, CLEANUP_DELAY_FAILURE);
        })
        .exhaustive()
        .catch((err) => {
          console.error('failed to process event', msg, err);
        })
        .finally(() => {
          checkAndCleanup();
        });
    });
  };

  const abortCache = async (taskId: string) => {
    worker.publishSync({ type: 'abort', taskId });
  };

  const clearCache = async (
    id: string,
    options: ClearOptions,
  ): Promise<void> => {
    const project = projectList.value.find(propEq(id, 'id'));
    if (!project) return; // project not found

    if (project.source === 'local' && options.project) {
      await dexie.viewer_projects_cache.delete(project.id);
      await removeProjectDir(project.id);
    } else if (
      project.source === 'cached' ||
      (project.source === 'local' && options.images)
    ) {
      const resolvedFileUrl = resolveUrl(project.file_url, document.baseURI);
      const projectWithResolvedUrl = { ...project, file_url: resolvedFileUrl };

      const { taskId, events } = await worker.submitTask({
        type: 'clear',
        project: projectWithResolvedUrl,
        options,
        baseUrl: document.baseURI,
      });
      const keys = cacheKeys(options);
      const name = (options.project ?? true) ? 'Clear project' : 'Clear images';
      startOperation(taskId, project.id, keys, name);
      // read the stream of messages from the worker until the cache operation is complete
      const subscription = events.subscribe(async (msg: ClearResult) => {
        subscriptions.push(subscription);

        await match(msg)
          .with({ status: 'progress' }, async (progress) => {
            updateOperation(progress.taskId, {
              status: 'running',
              progress: progress.info,
            });
          })
          .with({ status: 'completed' }, async (event) => {
            const { deletedProject, deletedAllImages, deletedCacheItems } =
              event;

            if (deletedProject) {
              await dexie.viewer_projects_cache.delete(id);
            } else {
              await dexie.viewer_projects_cache
                .where('id')
                .equals(id)
                .modify((p) => {
                  if (deletedAllImages || deletedCacheItems) {
                    p.cachedItems = pruneCachedItems(p.cachedItems || [], {
                      deletedAllImages,
                      deletedCacheItems,
                    });
                  }
                });
            }
            updateOperation(event.taskId, { status: 'completed' });
            scheduleCleanup(event.taskId, CLEANUP_DELAY_SUCCESS);
          })
          .with({ status: 'failure' }, async (event) => {
            updateOperation(event.taskId, {
              status: 'failure',
              error: event.error,
            });
            scheduleCleanup(event.taskId, CLEANUP_DELAY_FAILURE);
          })
          .exhaustive()
          .catch((err) => {
            console.error('failed to process clear event', msg, err);
          })
          .finally(() => {
            checkAndCleanup();
          });
      });
    }
  };

  const loadRemoteFile = async (project: ViewerProject) => {
    const fileURL = resolveUrl(project.file_url, document.baseURI);
    if (!fileURL) return;

    await $store.loadProject(async (setProgress) => {
      const result = await downloadFile(fileURL, async (progress) => {
        if (progress.type === 'stream') {
          await setProgress(`Downloaded ${formatBytes(progress.bytes)}`);
        } else if (progress.type === 'decode') {
          await setProgress(
            `Decoding ${formatBytes(progress.bytes)}/${formatBytes(progress.total)}`,
          );
        }
      });
      if ('error' in result) {
        throw new Error(`Failed to download ${project.file_url}`);
      } else {
        return {
          projectId: project.id,
          fileContents: bufferToString(result.data.buffer),
          fileName: fileURL.toString(),
          origin: 'remote',
        };
      }
    });
  };

  const loadCachedProject = async (
    project: ProjectListEntry,
  ): Promise<void> => {
    await $store.loadProject(async (setProgress) => {
      await setProgress(`Loading ${project.title} ...`);
      const fileContents = await loadCachedData(project);
      return {
        projectId: project.id,
        fileContents: fileContents,
        fileName: project.file_url,
        local: true,
        origin: project.origin,
      };
    });
  };

  const loadCachedData = (project: ViewerProject) =>
    readProjectFile(project.id);

  return {
    projectList,
    remoteProjectList,
    librarySettings,
    cacheOperations,
    hasActiveOperation: isOperationActive,
    clearOperation,
    // methods
    getProject,
    addProject,
    loadProject,
    cacheProject,
    abortCache,
    clearCache,

    loadCachedData,
  };
}

export async function setupLibrary() {
  const library = useViewerLibrary();
  const _config = useRuntimeConfig();
  const { data: response } = await useAsyncData(
    'projects',
    (): Promise<LibraryData> => fetchLibrary(_config.app.baseURL, $fetch),
  );

  if (isNotNil(response.value)) {
    library.remoteProjectList.value = response.value.items;
    library.librarySettings.value = omit(['items'], response.value);
  }
}
