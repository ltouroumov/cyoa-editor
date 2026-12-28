import { Base64 } from 'js-base64';
import * as R from 'ramda';
import { isNotEmpty } from 'ramda';

import type {
  ConditionTerm,
  PointType,
  ProjectNote,
  ProjectObj,
} from '~/lib/types/v1';
import type { PackRow, PackRowChoice } from '~/lib/types/viewer/backpack';
import type {
  ButtonState,
  Pictures,
  Selections,
} from '~/lib/types/viewer/selection';
import { emptyButtonState } from '~/lib/viewer/buttons/rules';
import { buildConditions } from '~/lib/viewer/conditions';
import {
  exportablePictures,
  splitFilePicture,
} from '~/lib/viewer/pictures/values';
import { stripHtml } from '~/lib/viewer/text';

export type ExportTextOptions = {
  exportHeaders: boolean;
  exportAddons: boolean;
};

type ExportInput = {
  packRows: PackRow[];
  buildNotes: Record<string, ProjectNote>;
};

type MarkdownInput = ExportInput & {
  projectName?: string;
  pointTypes: PointType[];
  selected: Selections;
  points: Record<string, number>;
  getObject: (id: string) => ProjectObj;
  getPointType: (id: string) => PointType;
  /** Active variables. */
  variables?: string[];
  /** How requirements name an id; `null` leaves it out. */
  nameOf?: (id: string) => string | null;
};

const formatObject = (obj: ProjectObj, count: number): string => {
  let result = obj.title;
  if (count > 1 || obj.isSelectableMultiple) {
    result += ` x ${count}`;
  }
  return result;
};

export const formatExportText = (
  { packRows, buildNotes }: ExportInput,
  options: ExportTextOptions,
): string => {
  let result = R.pipe(
    R.map(({ packRow, choices }: PackRow): string => {
      const choiceTitles = R.map(({ obj, addons, count }) => {
        let result = formatObject(obj, count);
        if (R.isNotEmpty(addons) && options.exportAddons) {
          const addonTitles = R.map((addon) => addon.title, addons);
          result += ` [${R.join(', ', addonTitles)}]`;
        }
        return result;
      }, choices);

      if (options.exportHeaders) {
        return R.concat(`**${packRow.title}**\n`, R.join(', ', choiceTitles));
      } else {
        return R.join(', ', choiceTitles);
      }
    }),
    R.join(options.exportHeaders ? '\n' : ', '),
  )(packRows);

  if (isNotEmpty(buildNotes)) {
    const notes = buildNotes;
    const rowNotes = R.pipe(
      R.map(({ packRow, choices }: PackRow) => {
        const choiceNotes = R.pipe(
          R.map(({ obj, count }: PackRowChoice) => {
            if (R.has(`obj:${obj.id}`, notes)) {
              const objNotes = notes[`obj:${obj.id}`];
              if (R.includes('\n', objNotes.text)) {
                return `${obj.title}:\n${objNotes.text.trim()}`;
              } else {
                return `${obj.title}: ${objNotes.text.trim()}`;
              }
            }
            return null;
          }),
          R.filter(R.isNotNil),
          R.join('\n'),
        )(choices);
        if (R.has(`row:${packRow.id}`, notes)) {
          const rowNotes = notes[`row:${packRow.id}`];
          return `**${packRow.title}**\n${rowNotes.text.trim()}\n${choiceNotes}`;
        } else if (R.isNotEmpty(choiceNotes)) {
          return `**${packRow.title}**\n${choiceNotes}`;
        } else {
          return null;
        }
      }),
      R.filter(R.isNotNil),
      R.join('\n'),
    )(packRows);
    const globalNotes = R.pipe(
      R.values,
      R.filter((note: ProjectNote) => R.startsWith('build-', note.id)),
      R.map((note: ProjectNote) => {
        return `**${note.title}**\n${note.text}`;
      }),
      R.join('\n'),
    )(notes);

    if (isNotEmpty(rowNotes)) {
      result += `\n\n==Build Notes==\n${rowNotes.trimEnd()}`;
    }
    if (isNotEmpty(globalNotes)) {
      result += `\n\n==Global Notes==\n${globalNotes.trimEnd()}`;
    }
  }

  return result;
};

export const formatLegacyExportCode = (
  selected: Selections,
  getObject: (id: string) => ProjectObj,
  variables: string[] = [],
  pictures: Pictures = {},
): string => {
  const choices = R.pipe(
    R.map(([id, amt]) => {
      const object = getObject(id);
      if (amt > 1 || object.isSelectableMultiple) return `${id}/ON#${amt}`;
      // The legacy viewer crashes on a bare id of an upload choice. Commas
      // separate entries, so a picture spells its own as `/CHAR#`.
      return object.isImageUpload
        ? `${id}/IMG#${(pictures[id] ?? '').replaceAll(',', '/CHAR#')}`
        : id;
    }),
  )(R.toPairs(selected));

  // Legacy codes keep variables in the same list as choices.
  return [...choices, ...variables].join(',');
};

export const formatExportCode = (
  selected: Selections,
  buildNotes: Record<string, ProjectNote>,
  buttons: ButtonState = emptyButtonState(),
  pictures: Pictures = {},
): string => {
  let result = R.pipe(
    R.map(([id, amt]) => {
      return amt > 1 ? `${id}:${amt}` : id;
    }),
    R.join(';'),
  )(R.toPairs(selected));

  const sections = [
    ['notes', buildNotes],
    ['variables', buttons.variables],
    ['points', buttons.amounts],
    ['images', exportablePictures(pictures, false)],
  ] as const;
  for (const [key, value] of sections) {
    if (R.isEmpty(value)) continue;
    const section = `${key}=${Base64.toBase64(JSON.stringify(value), true)}`;
    result = result ? `${result};${section}` : section;
  }

  // Files are base64 already: wrapping them in a section would encode them twice
  for (const [id, picture] of R.toPairs(pictures)) {
    const file = splitFilePicture(picture);
    if (!file) continue;
    const section = `file=${id}:${file.type}:${file.payload}`;
    result = result ? `${result};${section}` : section;
  }

  return result;
};

/** A requirement line, or `null` when there is nothing to name. */
const formatCondText = (
  req: ConditionTerm,
  nameOf: (id: string) => string | null,
): string | null => {
  let prefix = '';
  if (!req.required) {
    prefix = 'Incompatible: ';
  } else if (req.beforeText) {
    prefix = `${req.beforeText.trim()} `;
  }

  let body = '';
  if (req.type === 'id') {
    const name = nameOf(req.reqId);
    if (name === null) return null;
    body = name;
  } else if (req.type === 'or') {
    const ids = req.orRequired.map((entry) => entry.req).filter(Boolean);
    const names = ids.map(nameOf).filter((name) => name !== null);
    if (ids.length > 0 && names.length === 0) return null;
    body = names.join(', or ');
  }

  const suffix = req.afterText ? ` ${req.afterText.trim()}` : '';
  return `${prefix}${body}${suffix}`;
};

export const formatExportMarkdown = ({
  projectName,
  pointTypes,
  selected,
  points,
  packRows,
  buildNotes,
  getObject,
  getPointType,
  variables = [],
  nameOf = (id) => getObject(id)?.title ?? '???',
}: MarkdownInput): string => {
  // What requirements are checked against.
  const activeIds = [...(R.keys(selected) as string[]), ...variables];
  const lines: string[] = [];
  const addRequirement = (req: ConditionTerm): boolean => {
    const line = formatCondText(req, nameOf);
    if (line !== null) lines.push(`- ${line}`);
    return line !== null;
  };

  if (projectName) {
    lines.push(`# ${projectName}`);
    lines.push('');
  }

  const activeScores = pointTypes.filter(
    (pt) => R.isEmpty(pt.activatedId) || activeIds.includes(pt.activatedId),
  );
  if (activeScores.length > 0) {
    lines.push('## Scores');
    for (const pt of activeScores) {
      const value = points[pt.id] ?? 0;
      const parts = [pt.beforeText, String(value), pt.afterText].filter(
        Boolean,
      );
      lines.push(`- ${parts.join(' ')}`);
    }
    lines.push('');
  }

  for (const { packRow, choices } of packRows) {
    lines.push(`## ${packRow.title}`);
    lines.push('');

    for (const { obj, addons, count } of choices) {
      const titleSuffix =
        count > 1 || obj.isSelectableMultiple ? ` (x${count})` : '';
      lines.push(`### ${obj.title}${titleSuffix}`);

      const activeScoresForObj = obj.scores.filter((score) => {
        const cond = buildConditions(score);
        const pointType = getPointType(score.id);
        return (
          cond(activeIds, points) &&
          (R.isNil(pointType) ||
            R.isEmpty(pointType.activatedId) ||
            R.includes(pointType.activatedId, activeIds))
        );
      });
      for (const score of activeScoresForObj) {
        const absVal = Math.abs(Number.parseInt(score.value));
        const parts = [
          score.beforeText,
          String(absVal),
          score.afterText,
        ].filter(Boolean);
        if (parts.length > 0) lines.push(`- ${parts.join(' ')}`);
      }

      const visibleReqs = obj.requireds.filter((req) => req.showRequired);
      const reqLines = visibleReqs.filter(addRequirement).length;

      if (activeScoresForObj.length > 0 || reqLines > 0) {
        lines.push('');
      }

      const text = stripHtml(obj.text);
      if (text) {
        lines.push(text);
        lines.push('');
      }

      for (const addon of addons) {
        lines.push(`#### ${addon.title}`);
        if (addon.requireds.filter(addRequirement).length > 0) {
          lines.push('');
        }
        const addonText = stripHtml(addon.text);
        if (addonText) {
          lines.push(addonText);
        }
        lines.push('');
      }
    }
  }

  if (isNotEmpty(buildNotes)) {
    const notes = buildNotes;
    const rowNoteLines: string[] = [];

    for (const { packRow, choices } of packRows) {
      const hasRowNote = R.has(`row:${packRow.id}`, notes);
      const choiceNoteLines: string[] = [];

      for (const { obj } of choices) {
        if (R.has(`obj:${obj.id}`, notes)) {
          choiceNoteLines.push(
            `**${obj.title}:** ${notes[`obj:${obj.id}`].text.trim()}`,
          );
        }
      }

      if (hasRowNote || choiceNoteLines.length > 0) {
        rowNoteLines.push(`### ${packRow.title}`);
        if (hasRowNote)
          rowNoteLines.push(notes[`row:${packRow.id}`].text.trim());
        rowNoteLines.push(...choiceNoteLines);
        rowNoteLines.push('');
      }
    }

    if (rowNoteLines.length > 0) {
      lines.push('## Build Notes');
      lines.push('');
      lines.push(...rowNoteLines);
    }

    const globalNotes = R.pipe(
      R.values,
      R.filter((note: ProjectNote) => R.startsWith('build-', note.id)),
    )(notes) as ProjectNote[];

    if (isNotEmpty(globalNotes)) {
      lines.push('## Global Notes');
      lines.push('');
      for (const note of globalNotes) {
        lines.push(`### ${note.title}`);
        lines.push(note.text);
        lines.push('');
      }
    }
  }

  return lines.join('\n');
};
