import { Subject } from 'rxjs';

import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { sleep } from '~/lib/shared/sleep';
import type {
  SearchEvent,
  SearchResult,
  WorkerSearchResult,
} from '~/lib/types/viewer/search';
import { toSearchResults } from '~/lib/viewer/search/results';
import SearchWorker from '~/lib/viewer/search/worker?worker';

export function useSearch() {
  const { getRow, getObject, getObjectAddon } = useViewerProjectStore();
  const { project } = useViewerProjectRefs();
  const searchText = ref<string>('');
  const searchResults = ref<SearchResult[]>([]);
  const searchResultCount = ref<number>(0);
  const searchLoading = ref<boolean>(false);

  // WebWorker infrastructure
  const worker = ref<Worker | null>(null);
  const workerData = new Subject<any>();

  async function initSearchWorker() {
    if (worker.value) return;
    try {
      worker.value = new SearchWorker();
      worker.value.addEventListener('message', (event) => {
        workerData.next(event.data);
      });

      publishSync({
        type: 'init',
        project: project.value!.data,
      });
    } catch (e) {
      console.log('initSearchWorker', e);
    }
  }

  function closeSearchWorker() {
    if (!worker.value) return;
    worker.value.terminate();
  }

  function publishSync(event: SearchEvent): void {
    if (!worker.value) {
      throw new Error('Worker not initialized');
    }
    try {
      worker.value.postMessage({ event: JSON.stringify(event) });
    } catch (e) {
      console.log('publishSync', e);
    }
  }

  async function publishAsync<T>(event: SearchEvent): Promise<T> {
    if (!worker.value)
      return Promise.reject(new Error('Worker not initialized'));
    const replyTo = crypto.randomUUID();
    try {
      worker.value.postMessage({ event: JSON.stringify(event), replyTo });
    } catch (e) {
      console.log('publishAsync', e);
    }

    return new Promise((resolve, reject) => {
      const _sub = workerData.subscribe({
        next: (data) => {
          if (data.replyTo === replyTo) {
            resolve(JSON.parse(data.message));
            _sub.unsubscribe();
          }
        },
        error: (err) => {
          reject(err);
          _sub.unsubscribe();
        },
        complete: () => {
          reject(new Error('Worker completed without reply'));
          _sub.unsubscribe();
        },
      });
    });
  }

  async function runSearchAsync() {
    const query = searchText.value;
    const { results, count } = await publishAsync<{
      results: WorkerSearchResult[];
      count: number;
    }>({
      type: 'search',
      query,
    });
    // The query changed or search was closed while the worker was busy.
    if (query !== searchText.value) return;

    searchResultCount.value = count;
    searchResults.value = toSearchResults(results, {
      getRow,
      getObject,
      getObjectAddon,
    });
  }

  async function updateResults() {
    if (!project.value) return;

    searchLoading.value = true;
    await nextTick();
    await Promise.all([runSearchAsync(), sleep(400)]);

    searchLoading.value = false;
  }

  return {
    searchText,
    searchResults,
    searchResultCount,
    searchLoading,
    updateResults,
    initSearchWorker,
    closeSearchWorker,
  };
}
