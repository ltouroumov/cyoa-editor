import type {
  ObjStyles,
  ProjectStyles,
  RowStyles,
} from '~/lib/types/v1/styles';

export type _ArbReqId = {
  // Arbitrary number of reqId properties
  [K in `reqId${number}`]: string;
};

export type ConditionTerm = _ArbReqId & {
  id: string;
  reqId: string;
  reqPoints?: number;
  operator?: number;
  orRequired: { req: string }[];
  required: boolean;
  showRequired: boolean;
  type: 'id' | 'or' | 'points' | 'pointCompare';

  requireds: ConditionTerm[];

  beforeText: string;
  afterText: string;
};

export type HasRequirements = {
  requireds: ConditionTerm[];
};

export type HasId = {
  id: string;
};

export type HasImage = {
  image: string;
  imageIsUrl: boolean;
  imageLink: string;
  imageSourceTooltip?: string;
};

export type Score = {
  id: string;
  value: string;
  beforeText: string;
  afterText: string;
  showScore?: boolean;
  requireds: ConditionTerm[];
};

export type ObjAddon = {
  id?: string;
  title: string;
  text: string;
  image: string;
  imageIsUrl: boolean;
  imageLink: string;
  imageSourceTooltip?: string;
  requireds: ConditionTerm[];
};

export type ProjectObj = {
  id: string;
  requireds: ConditionTerm[];
  image: string;
  imageIsUrl: boolean;
  imageLink: string;
  imageSourceTooltip?: string;
  title: string;
  text: string;
  objectWidth?: string;
  scores: Score[];
  addons: ObjAddon[];
  activateOtherChoice: boolean;
  activateThisChoice: string;
  deactivateOtherChoice: boolean;
  deactivateThisChoice: string;
  cleanACtivatedOnSelect: boolean;
  groups: { id: string }[];

  multiplyPointtypeIsOn: boolean;
  multiplyPointtypeIsId: boolean;
  pointTypeToMultiply: string;
  multiplyWithThis: number | string;
  dividePointtypeIsOn: boolean;
  pointTypeToDivide: string;
  divideWithThis: number | string;

  isSelectableMultiple: boolean;
  isNotSelectable: boolean;
  isButtonObject?: boolean;
  isVisible: boolean;
  isImageUpload: boolean;
  numMultipleTimesMinus: number | string;
  numMultipleTimesPluss: number | string;
  multipleUseVariable: number;
  isMultipleUseVariable?: boolean;
  multipleScoreId: string;

  addToAllowChoice: boolean;
  numbAddToAllowChoice: number;
  idOfAllowChoice: string;

  isPrivateStyling: boolean;
  styling: ObjStyles | null;
  template: string | number;

  textfieldIsOn?: boolean;
  idOfTheTextfieldWord?: string;
  wordChangeSelect?: string;
  wordChangeDeselect?: string;

  randomWeight?: number | string;
};

export type ProjectRow = {
  id: string;
  requireds: ConditionTerm[];
  image: string;
  imageIsUrl: boolean;
  imageLink: string;
  imageSourceTooltip?: string;
  title: string;
  titleText?: string;

  objectWidth: string;
  rowJustify?: string;
  template?: string | number;
  width?: boolean;
  textIsRemoved?: boolean;
  choicesShareTemplate?: boolean;
  deselectChoices?: boolean;

  resultGroupId: string;
  allowedChoices: number;
  isInfoRow: boolean;
  isButtonRow: boolean;
  isResultRow: boolean;
  resultShowRowTitle?: boolean;

  // Button rows (`isButtonRow`)
  buttonText?: string;
  buttonId?: string;
  buttonType?: boolean;
  buttonTypeRadio?: string;
  buttonRandom?: boolean;
  buttonRandomNumber?: number | string;
  isWeightedRandom?: boolean;
  onlyUnselectedChoices?: boolean;
  onlyIfNoChoices?: boolean;
  btnPointAddon?: boolean;
  pointTypeRandom?: string;
  randomMin?: number | string;
  randomMax?: number | string;

  objects: ProjectObj[];

  isPrivateStyling: boolean;
  styling?: RowStyles;
};

export type PointType = {
  id: string;
  name: string;
  startingSum: number;
  activatedId: string;
  afterText: string;
  beforeText: string;
  belowZeroNotAllowed?: boolean;
  plussOrMinusAdded?: boolean;
  plussOrMinusInverted?: boolean;
  iconHeight?: string;
  iconWidth?: string;
  iconIsOn?: boolean;
  image?: string;
  imageOnSide?: boolean;
  imageSidePlacement?: boolean;
  initValue?: number;
  pointColorsIsOn?: boolean;
  positiveColor?: string | { hex: string };
  negativeColor?: string | { hex: string };
};

export type RowGroup = {
  id: string;
  name: string;
  elements: string[];
};

export type Variable = {
  id: string;
  isTrue?: boolean;
};

export type Word = {
  id: string;
  replaceText: string;
};

export type Project = {
  $projectId?: string;
  backpack: ProjectRow[];
  groups: RowGroup[];
  pointTypes: PointType[];
  rows: ProjectRow[];
  styling: ProjectStyles;
  variables?: Variable[];
  words?: Word[];
};

export type ProjectFile = {
  data: Project;
  fileName?: string;
  projectId?: string;
  projectName: string;
  projectHash: string;
};

export type EmptyProjectStore = {
  status: 'empty';
};
export type LoadingProjectStore = {
  status: 'loading';
  progress?: string;
};
export type LoadedProjectStore = {
  status: 'loaded';
  file: ProjectFile;
  local: boolean;
  origin?: 'local' | 'remote';
};

export type ProjectStore =
  EmptyProjectStore | LoadingProjectStore | LoadedProjectStore;

export type ProjectNote = {
  id: string;
  title: string;
  text: string;
};

export const EMPTY_PROJECT: Project = {
  rows: [],
  backpack: [],
  pointTypes: [],
  styling: {} as ProjectStyles,
  variables: [],
  groups: [],
};
