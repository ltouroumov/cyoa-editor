import { Base64 } from 'js-base64';
import * as R from 'ramda';

import type { ProjectNote } from '~/lib/types/v1';
import type { Pictures, Selections } from '~/lib/types/viewer/selection';
import { joinFilePicture, readPictures } from '~/lib/viewer/pictures/values';

// A picture entry of a legacy code: the choice id, then the picture.
const PICTURE_RX = /^([^/;,]+)\/IMG#(.*)$/;

// An uploaded file in a new-style code. Ids may hold `:`, the rest cannot.
const FILE_RX = /^(.*):([a-z]+):([^:]*)$/;

const LEGACY_RX =
  /^(?:[a-zA-Z0-9-_!@&.]+(?:\/ON#\d+)?)(?:,[a-zA-Z0-9-_!@&.]+(?:\/ON#\d+)?)*$/;

export type ImportResult = {
  selections: Selections;
  variables: string[];
  amounts: Record<string, number>;
  pictures: Pictures;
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
  let pictures: Pictures = {};

  // Variable ids may hold spaces, so they are taken out of a legacy list before
  // the rest is checked against the legacy shape.
  const parts = R.split(',', _code);
  const listed = parts.filter((part) => knownVariables.includes(part));
  const others = parts.filter((part) => !knownVariables.includes(part));
  // Picture entries do not fit the legacy shape either.
  const choices = others.filter((part) => !PICTURE_RX.test(part));

  if (choices.length === 0 || LEGACY_RX.test(choices.join(','))) {
    console.log(`Legacy Import Mode`);
    variables = listed;
    // In the order of the code: a choice may deactivate the ones before it
    others.forEach((part) => {
      const upload = PICTURE_RX.exec(part);
      const sepIdx = part.indexOf('/ON#');
      if (upload) {
        selections[upload[1]] = 1;
        pictures[upload[1]] = upload[2].replaceAll('/CHAR#', ',');
      } else if (sepIdx === -1) {
        selections[part] = 1;
      } else {
        const objId = part.substring(0, sepIdx);
        const amountS = part.substring(sepIdx + 4);
        selections[objId] = Number.parseInt(amountS);
      }
    });
    pictures = readPictures(pictures);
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
      if (part.startsWith('images=')) {
        Object.assign(
          pictures,
          readPictures(readSection('images', part.substring(7))),
        );
        return;
      }
      if (part.startsWith('file=')) {
        const file = FILE_RX.exec(part.substring(5));
        if (file) {
          const [, id, type, payload] = file;
          Object.assign(
            pictures,
            readPictures({ [id]: joinFilePicture(type, payload) }),
          );
        }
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
    pictures,
    notes,
  };
}
