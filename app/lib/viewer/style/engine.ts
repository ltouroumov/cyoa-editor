import { text } from './values';
import {
  barVariables,
  objVariables,
  projectVariables,
  rowBodyVariables,
  rowVariables,
} from './variables';
import type { Variables } from './variables';

import type {
  ObjStyles,
  ProjectStyles,
  RowStyles,
} from '~/lib/types/v1/styles';

export abstract class StyleGenerator<T> {
  abstract name: string;
  abstract gen(styling: T): string;
}

type BlockOptions = { container?: string; global?: boolean };

const declarations = <T>(styling: T, variables: Variables<T>): string =>
  Object.entries(variables)
    .map(([name, value]) => `${name}: ${value(styling)};`)
    .join('\n');

const selector = (
  className: string,
  { container, global }: BlockOptions,
): string =>
  `${container ? `${container} ` : ''}.${className}${global ? ':not(.hasPrivateStyling)' : ''}`;

export function createStyles<T>(
  styling: T,
  generators: StyleGenerator<T>[],
): string {
  return generators
    .map((generator) => generator.gen(styling).trim())
    .join('\n');
}

export class ProjectStylesGen extends StyleGenerator<ProjectStyles> {
  name = 'project';

  gen(styling: ProjectStyles): string {
    return `.project, .backpack-container {
${declarations(styling, projectVariables)}
background-color: ${text(styling, 'backgroundColor')};
background-image: var(--project-bg-image);
background-repeat: repeat;
}
.score-strip {
${declarations(styling, barVariables)}
}`;
  }
}

export class RowStylesGen extends StyleGenerator<RowStyles> {
  name = 'row';

  constructor(private readonly _options: BlockOptions = {}) {
    super();
  }

  gen(styling: RowStyles): string {
    const body = this._options.container
      ? declarations(styling, rowBodyVariables)
      : Object.keys(rowBodyVariables)
          .map((name) => `${name}: initial;`)
          .join('\n');
    return `${selector('project-row', this._options)} {
${declarations(styling, rowVariables)}
${body}
}`;
  }
}

export class ObjStylesGen extends StyleGenerator<ObjStyles> {
  name = 'obj';

  constructor(private readonly _options: BlockOptions = {}) {
    super();
  }

  gen(styling: ObjStyles): string {
    return `${selector('project-obj', this._options)} {
${declarations(styling, objVariables)}
}`;
  }
}
