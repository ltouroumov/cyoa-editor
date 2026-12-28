import { Base64 } from 'js-base64';
import * as R from 'ramda';

import type { ProjectNote } from '~/lib/types/v1';
import type { Selections } from '~/lib/types/viewer/selection';

const LEGACY_RX =
  /^(?:[a-zA-Z0-9-_!@&.]+(?:\/ON#\d+)?)(?:,[a-zA-Z0-9-_!@&.]+(?:\/ON#\d+)?)*$/;

export type ImportResult = {
  selections: Selections;
  variables: string[];
  amounts: Record<string, number>;
  notes?: Record<string, ProjectNote>;
};

const readSection = (name: string, b64: string): unknown => {
  try {
    return JSON.parse(Base64.fromBase64(b64));
  } catch (error) {
    console.error(`Failed to parse ${name}:`, error);
    return undefined;
  }
};

const readVariables = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];

const readAmounts = (value: unknown): Record<string, number> =>
  Object.fromEntries(
    Object.entries(value ?? {}).filter(([, amount]) => Number.isFinite(amount)),
  );

export function parseImportCode(
  code: string | undefined,
  knownVariables: string[] = [],
): ImportResult | null {
  let _code = code?.trim();

  if (!_code) {
    return null;
  }

  // Trim any trailing comma/semicolon, if present.
  if (_code.endsWith(',') || _code.endsWith(';')) {
    _code = _code.substring(0, _code.length - 1);
  }
  // Trim any leading comma/semicolon, if present.
  if (_code.startsWith(',') || _code.startsWith(';')) {
    _code = _code.substring(1);
  }

  const selections: Selections = {};
  let notes: Record<string, ProjectNote> | undefined;
  let variables: string[] = [];
  let amounts: Record<string, number> = {};

  // Variable ids may hold spaces, so they are taken out of a legacy list before
  // the rest is checked against the legacy shape.
  const parts = R.split(',', _code);
  const listed = parts.filter((part) => knownVariables.includes(part));
  const choices = parts.filter((part) => !knownVariables.includes(part));

  if (choices.length === 0 || LEGACY_RX.test(choices.join(','))) {
    console.log(`Legacy Import Mode`);
    variables = listed;
    choices.forEach((part) => {
      const sepIdx = part.indexOf('/ON#');
      if (sepIdx === -1) {
        selections[part] = 1;
      } else {
        const objId = part.substring(0, sepIdx);
        const amountS = part.substring(sepIdx + 4);
        selections[objId] = Number.parseInt(amountS);
      }
    });
  } else {
    R.split(';', _code).forEach((part) => {
      // Named sections hold everything that is not a choice
      if (part.startsWith('notes=')) {
        notes = readSection('notes', part.substring(6)) as typeof notes;
        return;
      }
      if (part.startsWith('variables=')) {
        variables = readVariables(readSection('variables', part.substring(10)));
        return;
      }
      if (part.startsWith('points=')) {
        amounts = readAmounts(readSection('points', part.substring(7)));
        return;
      }

      const sepIdx = part.indexOf(':');
      if (sepIdx === -1) {
        selections[part] = 1;
      } else {
        const [objId, amountS] = R.split(':', part);
        selections[objId] = Number.parseInt(amountS);
      }
    });
  }

  // Variables listed among the choices of a new-style code count too
  const stray = knownVariables.filter((id) => Object.hasOwn(selections, id));

  return {
    selections: R.omit(stray, selections),
    variables: R.uniq([...variables, ...stray]),
    amounts,
    notes,
  };
}
