import { z } from 'zod';

import type {
  ConditionTerm,
  HasImage,
  HasRequirements,
  ObjAddon,
  PointType,
  Project,
  ProjectObj,
  ProjectRow,
  RowGroup,
  Score,
  Variable,
} from '~/lib/types/v1';
import type {
  ObjStyles,
  ProjectStyles,
  RowStyles,
} from '~/lib/types/v1/styles';

// Real saves are looser than the V1 types: fields are missing, numbers are
// written as strings and switched-off styling can be any value. Parsing fills
// the gaps, so that the converters can rely on the types.

const isMissing = (value: unknown) => value === undefined || value === null;

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const asString = (value: unknown) =>
  typeof value === 'number' ? String(value) : value;

const asNumber = (value: unknown): number | undefined => {
  if (typeof value === 'string' && value.trim() === '') return undefined;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;

  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
};

// Unknown keys pass through at runtime without widening the parsed type, so that
// `z.toZod` can still check the known fields.
const keepUnknown = <T extends z.ZodObject>(schema: T): T =>
  schema.loose() as unknown as T;

// --- Leaf/Base Types ---

const id = z.preprocess(asString, z.string());

const str = z.preprocess(
  (value) => (isMissing(value) ? '' : asString(value)),
  z.string(),
);
const optionalStr = z.preprocess(
  (value) => (isMissing(value) ? undefined : asString(value)),
  z.string().optional(),
);

// Legacy only ever tests these for truth.
const bool = z.preprocess((value) => Boolean(value), z.boolean());
const optionalBool = z.preprocess(
  (value) => (isMissing(value) ? undefined : Boolean(value)),
  z.boolean().optional(),
);

const num = z.preprocess((value) => asNumber(value) ?? 0, z.number());
const optionalNum = z.preprocess(asNumber, z.number().optional());

const size = z.preprocess(
  (value) => value ?? '',
  z.union([z.string(), z.number()]),
);
const optionalSize = z.preprocess(
  (value) => value ?? undefined,
  z.union([z.string(), z.number()]).optional(),
);

const list = <T extends z.ZodType>(item: T) =>
  z.preprocess((value) => value ?? [], z.array(item));

const optionalColor = z.preprocess(
  (value) => value ?? undefined,
  z.union([z.string(), keepUnknown(z.object({ hex: z.string() }))]).optional(),
);

const PointTypeSchema = keepUnknown(
  z.toZod<PointType>()(
    z.object({
      id,
      name: str,
      startingSum: num,
      activatedId: str,
      afterText: str,
      beforeText: str,
      belowZeroNotAllowed: optionalBool,
      plussOrMinusAdded: optionalBool,
      plussOrMinusInverted: optionalBool,
      iconHeight: optionalStr,
      iconWidth: optionalStr,
      iconIsOn: optionalBool,
      image: optionalStr,
      imageOnSide: optionalBool,
      imageSidePlacement: optionalBool,
      initValue: optionalNum,
      pointColorsIsOn: optionalBool,
      positiveColor: optionalColor,
      negativeColor: optionalColor,
    }),
  ),
);

const RowGroupSchema = keepUnknown(
  z.toZod<RowGroup>()(
    z.object({
      id: str,
      name: str,
      // Legacy stores whole objects here; nothing reads them.
      elements: z.preprocess(() => [], z.array(z.string())),
    }),
  ),
);

const VariableSchema = keepUnknown(
  z.toZod<Variable>()(
    z.object({
      id: str,
      isTrue: optionalBool,
    }),
  ),
);

const WordSchema = keepUnknown(z.object({ id: str, replaceText: str }));

// --- Styles ---

// Style settings pass through unchecked: converters tolerate missing values, as
// the viewer does.
const ChoiceStylingSchema = z.preprocess(
  (value) => (isObject(value) ? value : null),
  z.custom<ObjStyles | null>(),
);
const RowStylingSchema = z.preprocess(
  (value) => (isObject(value) ? value : undefined),
  z.custom<RowStyles>().optional(),
);
const ProjectStylingSchema = z.preprocess(
  (value) => (isObject(value) ? value : {}),
  z.custom<ProjectStyles>(),
);

// --- Recursive / Complex Objects ---

// ConditionTerm is recursive (`requireds` holds nested terms), so the `requireds`
// field is declared through a getter that references this schema.
//
// MeanDelay condition objects carry an arbitrary number of `reqId1`, `reqId2`,
// ... keys next to the fixed fields. `looseObject` keeps them, which is why the
// result is asserted rather than checked with `z.toZod`.
const ConditionTermSchema: z.ZodType<ConditionTerm> = z.looseObject({
  id: str,
  reqId: str,
  // The viewer reads a blank threshold as zero, and a missing one as no limit.
  reqPoints: z.preprocess(
    (value) => (value === '' || value === null ? 0 : asNumber(value)),
    z.number().optional(),
  ),
  // Absent reads as `>=`; `''` becomes 0, which restricts nothing.
  operator: z.preprocess(
    (value) => (isMissing(value) ? undefined : (asNumber(value) ?? 0)),
    z.number().optional(),
  ),
  orRequired: list(z.looseObject({ req: str })),
  required: bool,
  showRequired: bool,
  // An unknown type restricts nothing, as in the viewer.
  type: str,
  get requireds() {
    return list(ConditionTermSchema);
  },
  beforeText: str,
  afterText: str,
}) as unknown as z.ZodType<ConditionTerm>;

const hasRequirements = {
  requireds: list(ConditionTermSchema),
};

const hasImage = {
  image: str,
  imageIsUrl: bool,
  imageLink: str,
  imageSourceTooltip: optionalStr,
};

const HasRequirementsSchema = z.toZod<HasRequirements>()(
  z.object(hasRequirements),
);

const HasImageSchema = z.toZod<HasImage>()(z.object(hasImage));

const ScoreSchema = keepUnknown(
  z.toZod<Score>()(
    z.object({
      ...HasRequirementsSchema.shape,
      id: str,
      value: str,
      beforeText: str,
      afterText: str,
      showScore: optionalBool,
    }),
  ),
);

const ObjAddonSchema = keepUnknown(
  z.toZod<ObjAddon>()(
    z.object({
      ...HasRequirementsSchema.shape,
      ...HasImageSchema.shape,
      id: optionalStr,
      title: str,
      text: str,
    }),
  ),
);

const ProjectObjSchema = keepUnknown(
  z.toZod<ProjectObj>()(
    z.object({
      ...HasRequirementsSchema.shape,
      ...HasImageSchema.shape,
      id,
      title: str,
      text: str,
      objectWidth: optionalStr,
      scores: list(ScoreSchema),
      addons: list(ObjAddonSchema),
      activateOtherChoice: bool,
      activateThisChoice: str,
      deactivateOtherChoice: bool,
      deactivateThisChoice: str,
      cleanACtivatedOnSelect: bool,
      groups: list(keepUnknown(z.object({ id: str }))),
      multiplyPointtypeIsOn: bool,
      multiplyPointtypeIsId: bool,
      pointTypeToMultiply: str,
      multiplyWithThis: size,
      dividePointtypeIsOn: bool,
      pointTypeToDivide: str,
      divideWithThis: size,
      isSelectableMultiple: bool,
      isNotSelectable: bool,
      isButtonObject: optionalBool,
      isVisible: bool,
      isImageUpload: bool,
      numMultipleTimesMinus: size,
      numMultipleTimesPluss: size,
      multipleUseVariable: num,
      isMultipleUseVariable: optionalBool,
      multipleScoreId: str,
      addToAllowChoice: bool,
      numbAddToAllowChoice: num,
      idOfAllowChoice: str,
      isPrivateStyling: bool,
      styling: ChoiceStylingSchema,
      template: size,
      textfieldIsOn: optionalBool,
      idOfTheTextfieldWord: optionalStr,
      wordChangeSelect: optionalStr,
      wordChangeDeselect: optionalStr,
      randomWeight: optionalSize,
    }),
  ),
);

const ProjectRowSchema = keepUnknown(
  z.toZod<ProjectRow>()(
    z.object({
      ...HasRequirementsSchema.shape,
      ...HasImageSchema.shape,
      id,
      title: str,
      titleText: optionalStr,
      objectWidth: str,
      rowJustify: optionalStr,
      template: optionalSize,
      width: optionalBool,
      textIsRemoved: optionalBool,
      choicesShareTemplate: optionalBool,
      deselectChoices: optionalBool,
      resultGroupId: str,
      allowedChoices: num,
      isInfoRow: bool,
      isButtonRow: bool,
      isResultRow: bool,
      resultShowRowTitle: optionalBool,
      buttonText: optionalStr,
      buttonId: optionalStr,
      buttonType: optionalBool,
      buttonTypeRadio: optionalStr,
      buttonRandom: optionalBool,
      buttonRandomNumber: optionalSize,
      isWeightedRandom: optionalBool,
      onlyUnselectedChoices: optionalBool,
      onlyIfNoChoices: optionalBool,
      btnPointAddon: optionalBool,
      pointTypeRandom: optionalStr,
      randomMin: optionalSize,
      randomMax: optionalSize,
      objects: list(ProjectObjSchema),
      isPrivateStyling: bool,
      styling: RowStylingSchema,
    }),
  ),
);

// --- Project ---

export const V1ProjectSchema = keepUnknown(
  z.toZod<Project>()(
    z.object({
      $projectId: optionalStr,
      backpack: list(ProjectRowSchema),
      groups: list(RowGroupSchema),
      pointTypes: list(PointTypeSchema),
      rows: z.array(ProjectRowSchema),
      styling: ProjectStylingSchema,
      variables: z.preprocess(
        (value) => value ?? undefined,
        z.array(VariableSchema).optional(),
      ),
      words: z.preprocess(
        (value) => value ?? undefined,
        z.array(WordSchema).optional(),
      ),
    }),
  ),
);
