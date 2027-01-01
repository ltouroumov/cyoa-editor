import type {
  SearchEntry,
  SearchKind,
} from '~/lib/editor/projectSearch/entries';
import { plainText } from '~/lib/editor/projectSearch/plainText';
import { normalizeSearchText } from '~/lib/shared/searchText';

export type SearchHit = {
  id: string;
  kind: SearchKind;
  label: string;
  snippet?: string;
};

export type ProjectSearchResults = {
  names: SearchHit[];
  nameCount: number;
  text: SearchHit[];
  textCount: number;
};

export type IndexedEntry = {
  entry: SearchEntry;
  /** Cleaned names and id. */
  names: string[];
  allNames: string;
  allText: string;
};

const WORDS_BEFORE = 4;
const WORDS_AFTER = 10;
const SNIPPET_LENGTH = 120;

const clean = (value: string) => normalizeSearchText(plainText(value));

export function indexEntries(entries: SearchEntry[]): IndexedEntry[] {
  return entries.map((entry) => {
    const names = [...entry.names, entry.id].map(clean);
    return {
      entry,
      names,
      allNames: names.join(' '),
      allText: entry.text.map(clean).join(' '),
    };
  });
}

function snippet(text: string[], terms: string[]): string | undefined {
  for (const term of terms) {
    for (const field of text) {
      // A term has no spaces, so it lies within one word.
      const words = plainText(field).split(/\s+/).filter(Boolean);
      const at = words.findIndex((w) => normalizeSearchText(w).includes(term));
      if (at < 0) continue;

      const start = Math.max(0, at - WORDS_BEFORE);
      const end = at + WORDS_AFTER + 1;
      const cut =
        (start > 0 ? '…' : '') +
        words.slice(start, end).join(' ') +
        (end < words.length ? '…' : '');
      return cut.length > SNIPPET_LENGTH
        ? `${cut.slice(0, SNIPPET_LENGTH)}…`
        : cut;
    }
  }
  return undefined;
}

const toHit = ({ entry: { id, kind, label } }: IndexedEntry): SearchHit => ({
  id,
  kind,
  label: plainText(label).trim() || id,
});

/**
 * Entries with every word of the query: by name, closest first, then by name
 * and text together.
 */
export function searchEntries(
  index: IndexedEntry[],
  query: string,
  limit = 50,
): ProjectSearchResults {
  const cleaned = normalizeSearchText(query);
  const terms = cleaned.split(' ').filter(Boolean);
  // Exact names, then names starting with the query, then the rest.
  const ranks: IndexedEntry[][] = [[], [], []];
  const inText: IndexedEntry[] = [];

  if (terms.length > 0) {
    for (const indexed of index) {
      const { names, allNames, allText } = indexed;
      if (terms.every((t) => allNames.includes(t))) {
        const rank = names.includes(cleaned)
          ? 0
          : names.some((n) => n.startsWith(cleaned))
            ? 1
            : 2;
        ranks[rank]!.push(indexed);
      } else if (
        terms.every((t) => allNames.includes(t) || allText.includes(t))
      ) {
        inText.push(indexed);
      }
    }
  }

  const named = ranks.flat();
  return {
    names: named.slice(0, limit).map(toHit),
    nameCount: named.length,
    text: inText.slice(0, limit).map((indexed) => ({
      ...toHit(indexed),
      snippet: snippet(indexed.entry.text, terms),
    })),
    textCount: inText.length,
  };
}
