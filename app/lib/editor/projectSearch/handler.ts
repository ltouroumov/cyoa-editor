import type { SearchEntry } from '~/lib/editor/projectSearch/entries';
import {
  type IndexedEntry,
  type ProjectSearchResults,
  indexEntries,
  searchEntries,
} from '~/lib/editor/projectSearch/match';

export type SearchRequest =
  | { type: 'load'; loadId: number; entries: SearchEntry[] }
  | { type: 'search'; requestId: number; query: string };

export type SearchResponse =
  | { type: 'ready'; loadId: number }
  | { type: 'results'; requestId: number; results: ProjectSearchResults }
  | { type: 'error'; message: string };

/** What the search worker does with each message. */
export function createSearchHandler() {
  let index: IndexedEntry[] = [];

  return (request: SearchRequest): SearchResponse => {
    try {
      if (request.type === 'load') {
        index = indexEntries(request.entries);
        return { type: 'ready', loadId: request.loadId };
      }
      return {
        type: 'results',
        requestId: request.requestId,
        results: searchEntries(index, request.query),
      };
    } catch (error) {
      console.error('Project search failed', error);
      return { type: 'error', message: String(error) };
    }
  };
}
