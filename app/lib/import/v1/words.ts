import type { ImportContext } from '~/lib/import/v1/context';
import { isScoreWord } from '~/lib/import/v1/ids';
import { createId } from '~/lib/types/v2/id';
import type { Case } from '~/lib/types/v2/switch';

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Writes V1 word tokens as `{{id}}`. `tokens` maps each token to its ID. */
export function createTokenizer(
  tokens: Map<string, string>,
): (text: string) => string {
  if (tokens.size === 0) return (text) => text;

  // One pass, longest first: what it inserts is never looked at again.
  const pattern = new RegExp(
    [...tokens.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escapeRegExp)
      .join('|'),
    'g',
  );
  return (text) =>
    text.replace(pattern, (token) => `{{${tokens.get(token)!}}}`);
}

export function convertWords(ctx: ImportContext): void {
  const { legacy, data, ids, text, warn } = ctx;
  const choices = legacy.rows.flatMap((row) => row.objects);

  for (const word of legacy.words ?? []) {
    if (word.id === '' || isScoreWord(legacy, word.id)) continue;

    const id = ids.of(word);
    const fallback = text(word.replaceText);
    const cases: Case<string>[] = choices
      .filter(
        (obj) => obj.textfieldIsOn && obj.idOfTheTextfieldWord === word.id,
      )
      .map((obj) => ({
        id: createId(),
        when: { isSelected: ids.of(obj) },
        value: text(obj.wordChangeSelect ?? ''),
      }));

    if (cases.length > 1) {
      warn({
        code: 'word-order',
        objectId: id,
        message: `Several choices change the word "${word.id}". V1 shows the one picked last; the first in project order now wins.`,
      });
    }

    data.content.words[id] = {
      id,
      name: word.id,
      value: cases.length === 0 ? fallback : { default: fallback, cases },
    };
  }
}
