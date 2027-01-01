import {
  type SearchRequest,
  createSearchHandler,
} from '~/lib/editor/projectSearch/handler';

const handle = createSearchHandler();

self.addEventListener('message', (event: MessageEvent<SearchRequest>) => {
  self.postMessage(handle(event.data));
});
