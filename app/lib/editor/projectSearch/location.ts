import type { SearchKind } from '~/lib/editor/projectSearch/entries';
import type { SearchHit } from '~/lib/editor/projectSearch/match';
import {
  type StackSource,
  buildStackFromObjectId,
} from '~/lib/editor/screenStack';
import type { EditorRoot } from '~/lib/editor/sections';

// The section of each kind, and the screen hint where it has its own screen.
const LOCATIONS: Record<SearchKind, [EditorRoot, string?]> = {
  page: ['content', 'object'],
  row: ['content', 'object'],
  choice: ['content', 'object'],
  addon: ['content', 'object'],
  button: ['content', 'object'],
  score: ['scores', 'score'],
  style: ['styles', 'style'],
  image: ['media', 'image'],
  variable: ['variables'],
  group: ['groups'],
  word: ['words'],
};

/** The section and screens that show a search result. */
export function resultLocation(
  source: StackSource,
  { id, kind }: Pick<SearchHit, 'id' | 'kind'>,
): { root: EditorRoot; stack: any[] } {
  const [root, hint] = LOCATIONS[kind];
  return {
    root,
    stack: hint ? buildStackFromObjectId(source, id, hint) : [],
  };
}
