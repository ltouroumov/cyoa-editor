import { includes, isEmpty, toLower } from 'ramda';

import type { AnyObject, ChoiceObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';

export type SearchResults = { choices: ChoiceObject[]; count: number };

/** Choices whose name or id contains the query. */
export function searchChoices(
  objects: Iterable<AnyObject>,
  query: string,
  limit = 50,
): SearchResults {
  const _searchLC = toLower(query);
  if (isEmpty(_searchLC)) {
    return { choices: [], count: 0 };
  }

  const choices: ChoiceObject[] = [];
  let count = 0;
  for (const object of objects) {
    if (
      object.type === ObjectType.choice &&
      (includes(_searchLC, toLower(object.name)) ||
        includes(_searchLC, toLower(object.id)))
    ) {
      count++;
      if (choices.length < limit) {
        choices.push(object);
      }
    }
  }

  return { choices, count };
}
