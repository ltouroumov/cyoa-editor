import { pendingEdits } from '~/composables/editor/draft/useDraft';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { collectSearchEntries } from '~/lib/editor/projectSearch/entries';
import type {
  SearchRequest,
  SearchResponse,
} from '~/lib/editor/projectSearch/handler';
import type { ProjectSearchResults } from '~/lib/editor/projectSearch/match';

export type SearchPort = Pick<
  Worker,
  'postMessage' | 'terminate' | 'addEventListener'
>;

const FAILED = 'Search failed. Close and reopen to try again.';

/**
 * Searches the project in a worker, which gets a fresh copy of the text when
 * search is open and the project has changed since the last one.
 */
export function useProjectSearch(
  open: Ref<boolean>,
  query: Ref<string>,
  createWorker: () => SearchPort,
) {
  const store = useProjectStore();

  const results = shallowRef<ProjectSearchResults | null>(null);
  const preparing = ref(false);
  const error = ref<string | null>(null);

  let worker: SearchPort | undefined;
  /** What the worker holds: an import replaces the map, an edit the version. */
  let sent: { objects: unknown; version: number } | undefined;
  let loadId = 0;
  let requestId = 0;

  function stop() {
    worker?.terminate();
    worker = undefined;
    sent = undefined;
    preparing.value = false;
  }

  function fail(reason: unknown) {
    console.error('Project search failed', reason);
    stop();
    results.value = null;
    error.value = FAILED;
  }

  function start(): SearchPort {
    const started = createWorker();
    started.addEventListener('message', (event) => {
      if (started !== worker) return;
      const response = (event as MessageEvent<SearchResponse>).data;
      if (response.type === 'error') fail(response.message);
      else if (response.type === 'ready') {
        if (response.loadId === loadId) preparing.value = false;
      } else if (response.requestId === requestId) {
        results.value = response.results;
      }
    });
    started.addEventListener('error', (event) => {
      if (started === worker) fail(event);
    });
    return started;
  }

  const send = (request: SearchRequest) => worker!.postMessage(request);

  function load() {
    const objects = toRaw(store.objects);
    const version = store.changeVersion;
    if (sent?.objects === objects && sent.version === version) return;

    worker ??= start();
    const entries = collectSearchEntries({
      objects,
      children: toRaw(store.children),
      scores: toRaw(store.scores),
      groups: toRaw(store.groups),
      variables: toRaw(store.variables),
      words: toRaw(store.words),
      styles: toRaw(store.styles),
      media: toRaw(store.media),
    });
    send({ type: 'load', loadId: ++loadId, entries });
    sent = { objects, version };
    preparing.value = true;
    results.value = null;
  }

  function sync() {
    if (!open.value || error.value) return;
    try {
      load();
      // Replies to earlier queries are no longer wanted.
      requestId++;
      if (query.value.trim() === '') results.value = null;
      else send({ type: 'search', requestId, query: query.value });
    } catch (reason) {
      fail(reason);
    }
  }

  watch(
    [open, query, () => store.changeVersion, () => store.objects],
    ([isOpen], [wasOpen]) => {
      if (!isOpen) {
        requestId++;
        results.value = null;
        return;
      }
      if (!wasOpen) {
        error.value = null;
        pendingEdits.flush();
      }
      sync();
    },
  );
  onScopeDispose(stop);

  return { results, preparing, error };
}
