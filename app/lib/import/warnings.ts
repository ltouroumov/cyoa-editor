export type WarningCode =
  | 'id-renamed'
  | 'missing-reference'
  | 'lasting-exclusion'
  | 'reset-dropped'
  | 'word-order'
  | 'score-overlap'
  | 'inert-button'
  | 'backpack-duplicate'
  | 'backpack-choices'
  | 'backpack-condition'
  | 'result-row-choices'
  | 'addon-labels';

/** Something an import could not carry over as it was. */
export type ImportWarning = {
  code: WarningCode;
  objectId?: string;
  message: string;
};

export type Warn = (warning: ImportWarning) => void;
